import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { useApp } from '@/contexts/AppContext'
import { fetchAvailableAnimalPartners } from '@/lib/partner/api'
import {
  CARE_PROFESSION_OPTIONS,
  CARE_URGENCY_OPTIONS,
  createCareMission,
  searchOwnersForCareMission,
  type OwnerSearchHit,
} from '@/lib/partner/care-missions'
import type { AnimalPartner } from '@/lib/partner/types'
import type { CareMissionUrgency } from '@/lib/partner/types'

const selectClass = 'mt-1.5 w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900'

type Props = {
  role: 'admin' | 'pro'
  onCreated?: () => void
}

export function CareMissionForm({ role, onCreated }: Props) {
  const { currentUser } = useApp()
  const [partners, setPartners] = useState<AnimalPartner[]>([])
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<OwnerSearchHit[]>([])
  const [owner, setOwner] = useState<OwnerSearchHit | null>(null)
  const [petIds, setPetIds] = useState<string[]>([])
  const [ownerLabel, setOwnerLabel] = useState('')
  const [animalsLabel, setAnimalsLabel] = useState('')
  const [motif, setMotif] = useState('')
  const [urgency, setUrgency] = useState<CareMissionUrgency>('high')
  const [locationText, setLocationText] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [durationLabel, setDurationLabel] = useState('')
  const [professionalType, setProfessionalType] = useState('petsitter')
  const [partnerId, setPartnerId] = useState('')
  const [extraNotes, setExtraNotes] = useState('')
  const [earlyPerformance, setEarlyPerformance] = useState(false)
  const [ackFullLoss, setAckFullLoss] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    void fetchAvailableAnimalPartners().then((r) => {
      setPartners(r.list)
      if (r.error) setErr(r.error)
    })
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setHits([])
      return
    }
    const t = window.setTimeout(() => {
      void searchOwnersForCareMission(q).then((r) => {
        setHits(r.list)
        if (r.error) setErr(r.error)
      })
    }, 250)
    return () => window.clearTimeout(t)
  }, [query])

  const togglePet = (id: string) => {
    setPetIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      const names = (owner?.pets ?? []).filter((p) => next.includes(p.id)).map((p) => p.name)
      if (names.length) setAnimalsLabel(names.join(', '))
      return next
    })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    if (!currentUser) {
      setErr('Session expirée.')
      return
    }
    if (!motif.trim() || !locationText.trim() || !professionalType) {
      setErr('Motif, lieu et type de professionnel sont obligatoires.')
      return
    }
    const label = ownerLabel.trim() || owner?.label || ''
    const animals = animalsLabel.trim()
    if (!label && !owner) {
      setErr('Indiquez le propriétaire (compte ou nom).')
      return
    }
    if (!animals && petIds.length === 0) {
      setErr('Indiquez le ou les animaux concernés.')
      return
    }
    // Urgence animale ≠ suppression automatique du droit de rétractation sur le contrat de garde
    // (contrat distinct de l'abonnement SecurPats ; remboursement = professionnel qui encaisse).
    if (scheduledAt) {
      const start = new Date(scheduledAt).getTime()
      const within14d = Number.isFinite(start) && start - Date.now() < 14 * 86400000
      if (within14d && !earlyPerformance) {
        setErr('Prestation avant la fin du délai de rétractation : cochez la demande d’exécution anticipée.')
        return
      }
    }

    setBusy(true)
    const who = `${currentUser.firstName} ${currentUser.lastName}`.trim()
    try {
      const { getSupabaseSafe } = await import('@/lib/supabase/client')
      const sb = getSupabaseSafe()
      if (sb && (earlyPerformance || ackFullLoss)) {
        await sb.from('early_performance_consents').insert({
          user_id: currentUser.id,
          contract_type: 'care_mission',
          contract_ref: owner?.id || label,
          request_early: earlyPerformance,
          acknowledge_full_loss: ackFullLoss,
          cgv_version: '2026-12-17',
          meta: { urgency, professionalType, note: 'Contrat de garde distinct de l’abonnement SecurPats' },
        })
      }
    } catch {
      /* non bloquant si migration pas encore appliquée */
    }
    const { error } = await createCareMission({
      partnerId: partnerId || null,
      ownerId: owner?.id ?? null,
      ownerLabel: label || owner?.label || '',
      petIds,
      animalsLabel: animals,
      motif,
      urgency,
      locationText,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      durationLabel,
      professionalType,
      extraNotes: [
        extraNotes,
        earlyPerformance ? '[Exécution anticipée demandée expressément]' : '',
        ackFullLoss ? '[Reconnaissance perte rétractation si prestation pleinement exécutée]' : '',
      ].filter(Boolean).join('\n'),
      triggeredBy: currentUser.id,
      triggeredByLabel: who || currentUser.email,
      triggeredByRole: role,
    })
    setBusy(false)
    if (error) {
      setErr(error)
      return
    }
    setMsg(
      partnerId
        ? 'Mission proposée au partenaire. Une notification a été envoyée.'
        : 'Mission créée en attente de prise en charge. Une notification a été envoyée.',
    )
    setMotif('')
    setLocationText('')
    setDurationLabel('')
    setExtraNotes('')
    setScheduledAt('')
    setPartnerId('')
    setPetIds([])
    setAnimalsLabel('')
    setOwner(null)
    setOwnerLabel('')
    setQuery('')
    onCreated?.()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {err && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</div>}
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{msg}</div>
      )}

      <Input
        label="Rechercher un propriétaire (nom ou email)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Au moins 2 lettres"
      />
      {hits.length > 0 && !owner && (
        <ul className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-40 overflow-auto">
          {hits.map((hit) => (
            <li key={hit.id}>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
                onClick={() => {
                  setOwner(hit)
                  setOwnerLabel(hit.label)
                  setQuery('')
                  setHits([])
                  setPetIds([])
                }}
              >
                <span className="font-medium">{hit.label}</span>
                <span className="text-slate-500"> · {hit.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {owner && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm flex justify-between gap-2">
          <span>
            Compte : <strong>{owner.label}</strong>
            {owner.phone ? ` · ${owner.phone}` : ''}
          </span>
          <button type="button" className="text-slate-500 underline" onClick={() => setOwner(null)}>
            Retirer
          </button>
        </div>
      )}
      {owner && owner.pets.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-slate-700">Animaux du compte</legend>
          {owner.pets.map((pet) => (
            <label key={pet.id} className="flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={petIds.includes(pet.id)}
                onChange={() => togglePet(pet.id)}
              />
              {pet.name}
            </label>
          ))}
        </fieldset>
      )}

      <Input
        label="Propriétaire (si hors compte ou précision)"
        value={ownerLabel}
        onChange={(e) => setOwnerLabel(e.target.value)}
        placeholder="Nom du propriétaire"
      />
      <Input
        label="Animal ou animaux"
        value={animalsLabel}
        onChange={(e) => setAnimalsLabel(e.target.value)}
        placeholder="Ex. Nala (chienne), 2 chats"
      />
      <Input label="Motif de la mission" required value={motif} onChange={(e) => setMotif(e.target.value)} />
      <label className="block text-sm font-medium text-slate-700">
        Niveau d’urgence
        <select className={selectClass} value={urgency} onChange={(e) => setUrgency(e.target.value as CareMissionUrgency)}>
          {CARE_URGENCY_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
      </label>
      <Input
        label="Lieu d’intervention"
        required
        value={locationText}
        onChange={(e) => setLocationText(e.target.value)}
        placeholder="Adresse ou commune"
      />
      <div className="grid sm:grid-cols-2 gap-3">
        <Input
          label="Date de prise en charge"
          type="datetime-local"
          value={scheduledAt}
          onChange={(e) => setScheduledAt(e.target.value)}
        />
        <Input
          label="Durée estimée"
          value={durationLabel}
          onChange={(e) => setDurationLabel(e.target.value)}
          placeholder="Ex. 48 h, 3 jours"
        />
      </div>
      <label className="block text-sm font-medium text-slate-700">
        Type de professionnel recherché
        <select className={selectClass} value={professionalType} onChange={(e) => setProfessionalType(e.target.value)} required>
          {CARE_PROFESSION_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Partenaire à qui proposer la mission
        <select className={selectClass} value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
          <option value="">— Aucun pour l’instant (en attente) —</option>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.companyName}{p.city ? ` · ${p.city}` : ''}
            </option>
          ))}
        </select>
      </label>
      {partners.length === 0 && (
        <p className="text-xs text-slate-500">Aucun partenaire validé. La mission restera en attente de prise en charge.</p>
      )}
      <Textarea
        label="Informations complémentaires"
        value={extraNotes}
        onChange={(e) => setExtraNotes(e.target.value)}
        rows={3}
        placeholder="Accès, comportement, vétérinaire, consignes…"
      />
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3 text-sm text-slate-700">
        <p>
          Le contrat de garde est distinct de l&apos;abonnement SecurPats. Le remboursement d&apos;une prestation
          de garde relève du professionnel qui a conclu le contrat et encaissé le paiement. Une urgence animale
          ne supprime pas automatiquement un éventuel droit de rétractation.
        </p>
        <label className="flex items-start gap-2 cursor-pointer">
          <input type="checkbox" className="mt-1" checked={earlyPerformance} onChange={(e) => setEarlyPerformance(e.target.checked)} />
          <span>
            Je demande expressément que la prestation de garde commence avant l&apos;expiration du délai légal
            de rétractation applicable (lorsque ce délai s&apos;applique au contrat de garde).
          </span>
        </label>
        <label className="flex items-start gap-2 cursor-pointer">
          <input type="checkbox" className="mt-1" checked={ackFullLoss} onChange={(e) => setAckFullLoss(e.target.checked)} />
          <span>
            Je reconnais que si la prestation est pleinement exécutée avant la fin du délai, le droit de
            rétractation peut être perdu lorsque les conditions légales sont réunies.
          </span>
        </label>
      </div>
      <Button type="submit" icon={Send} loading={busy}>
        {partnerId ? 'Proposer la mission' : 'Créer la mission'}
      </Button>
    </form>
  )
}
