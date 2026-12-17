import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, HeartHandshake, ScrollText, Send } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Textarea } from '@/components/ui/Input'
import { useApp, useOwnerPets, useOwnerReferents } from '@/contexts/AppContext'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import {
  createSupportRequest,
  fetchDeathDispositions,
  fetchOwnerOrientations,
  fetchProtectionPlan,
  upsertProtectionPlan,
  type DeathDispositionRow,
  type OrientationRow,
  type ProtectionPlanRow,
} from '@/lib/protection/api'
import { downloadProtectionPlanPdf } from '@/lib/protection/document'
import {
  COMMERCIAL_MESSAGE,
  LEGAL_DISCLAIMER,
  PLAN_STATUSES,
  PROTECTION_SITUATIONS,
  planStatusLabel,
} from '@/lib/protection/types'

export default function AnticipateFuturePage() {
  const { currentUser } = useApp()
  const pets = useOwnerPets()
  const referents = useOwnerReferents()
  const [plan, setPlan] = useState<ProtectionPlanRow | null>(null)
  const [dispositions, setDispositions] = useState<DeathDispositionRow[]>([])
  const [orientations, setOrientations] = useState<OrientationRow[]>([])
  const [situations, setSituations] = useState<string[]>([])
  const [temporary, setTemporary] = useState('')
  const [definitive, setDefinitive] = useState('')
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState('to_complete')
  const [supportMsg, setSupportMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [missingSql, setMissingSql] = useState(false)

  const load = useCallback(async () => {
    if (!currentUser || !isSupabaseConfigured()) return
    setErr('')
    const [{ data, error }, disp, oris] = await Promise.all([
      fetchProtectionPlan(currentUser.id),
      fetchDeathDispositions(currentUser.id),
      fetchOwnerOrientations(currentUser.id),
    ])
    if (error && /owner_protection_plans|does not exist|schema cache/i.test(error.message)) {
      setMissingSql(true)
      setErr('Fonctionnalité en cours d’activation : appliquez docs/A_APPLIQUER_SQL_058_owner_protection_plan.sql')
      return
    }
    if (error) {
      setErr(error.message)
      return
    }
    setMissingSql(false)
    if (data) {
      const row = data as unknown as ProtectionPlanRow
      setPlan(row)
      setSituations(row.situations || [])
      setTemporary(row.temporary_solutions || '')
      setDefinitive(row.definitive_solutions || '')
      setNotes(row.owner_notes || '')
      setStatus(row.status || 'to_complete')
    }
    setDispositions((disp.data || []) as unknown as DeathDispositionRow[])
    setOrientations((oris.data || []) as unknown as OrientationRow[])
  }, [currentUser?.id])

  useEffect(() => {
    void load()
  }, [load])

  const veterinarian = useMemo(() => {
    return pets
      .map((p) => [p.vetName, p.vetPhone, p.vetAddress].filter(Boolean).join(' — '))
      .filter(Boolean)
      .join(' · ')
  }, [pets])

  const toggleSit = (id: string) => {
    setSituations((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const savePlan = async () => {
    if (!currentUser) return
    setBusy(true)
    setErr('')
    setOk('')
    const { data, error } = await upsertProtectionPlan(currentUser.id, {
      situations,
      temporary_solutions: temporary,
      definitive_solutions: definitive,
      owner_notes: notes,
      status: status as ProtectionPlanRow['status'],
    })
    setBusy(false)
    if (error) {
      setErr(error.message)
      return
    }
    setPlan(data as unknown as ProtectionPlanRow)
    setOk('Plan de protection enregistré.')
  }

  const requestSupport = async () => {
    if (!currentUser) return
    if (!situations.length && !supportMsg.trim()) {
      setErr('Sélectionnez au moins une situation ou décrivez votre besoin.')
      return
    }
    setBusy(true)
    setErr('')
    setOk('')
    const { error } = await createSupportRequest({
      ownerId: currentUser.id,
      planId: plan?.id,
      situations,
      message: supportMsg.trim() || 'Demande d’accompagnement SecurPats',
    })
    setBusy(false)
    if (error) {
      setErr(error.message)
      return
    }
    setStatus('request_sent')
    setOk('Demande transmise à l’administrateur SecurPats.')
    setSupportMsg('')
    await load()
  }

  const exportPdf = async () => {
    if (!currentUser) return
    setBusy(true)
    try {
      await downloadProtectionPlanPdf({
        ownerLabel: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        ownerEmail: currentUser.email,
        ownerPhone: currentUser.phone || '',
        qrHint: currentUser.qrToken ? 'QR foyer actif (token non imprimé en clair)' : 'QR à activer depuis Mon QR code',
        pets: pets.map((p) => ({ id: p.id, name: p.name, species: p.species })),
        referents: referents.map((r) => ({
          name: `${r.firstName || ''} ${r.lastName || ''}`.trim(),
          phone: r.phone || '',
          relation: r.email || '',
        })),
        veterinarian,
        plan,
        dispositions,
        orientations,
      })
      setOk('PDF généré.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Export PDF impossible')
    }
    setBusy(false)
  }

  const markOrientation = async (id: string, next: string) => {
    const { error } = await getSupabase()
      .from('owner_orientations')
      .update({ status: next, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) setErr(error.message)
    else await load()
  }

  return (
    <DashboardLayout variant="owner" title="Anticiper l’avenir de mon animal">
      <div className="max-w-3xl space-y-5">
        <Card padding="lg" className="border border-teal-200 bg-teal-50/70 space-y-2">
          <p className="text-sm text-slate-800 leading-relaxed">{COMMERCIAL_MESSAGE}</p>
          <p className="text-xs text-slate-600">{LEGAL_DISCLAIMER}</p>
          <p className="text-xs text-slate-600">
            Abonnement SecurPats : 4,99 € / mois ou 49,90 € / an. Une orientation vers un organisme
            extérieur ne résilie pas automatiquement votre abonnement.
          </p>
        </Card>

        {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
        {ok && <p className="text-sm text-emerald-700" role="status">{ok}</p>}

        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Mon plan de protection</h2>
              <p className="text-sm text-slate-600">
                Statut : <strong>{planStatusLabel(status)}</strong>
                {plan?.last_reviewed_at
                  ? ` · actualisé le ${new Date(plan.last_reviewed_at).toLocaleDateString('fr-FR')}`
                  : ''}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" icon={Download} disabled={busy || missingSql} onClick={() => void exportPdf()}>
              PDF plan de protection
            </Button>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-slate-800">Situations à anticiper (plusieurs choix possibles)</legend>
            {PROTECTION_SITUATIONS.map((s) => (
              <label key={s.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={situations.includes(s.id)} onChange={() => toggleSit(s.id)} disabled={missingSql} />
                <span>{s.label}</span>
              </label>
            ))}
          </fieldset>

          <label className="block text-sm">
            Statut du plan
            <select
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              value={status}
              disabled={missingSql}
              onChange={(e) => setStatus(e.target.value)}
            >
              {PLAN_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>

          <Textarea label="Solutions de prise en charge temporaire" rows={3} value={temporary} disabled={missingSql} onChange={(e) => setTemporary(e.target.value)} />
          <Textarea label="Solutions de prise en charge définitive" rows={3} value={definitive} disabled={missingSql} onChange={(e) => setDefinitive(e.target.value)} />
          <Textarea label="Notes personnelles" rows={2} value={notes} disabled={missingSql} onChange={(e) => setNotes(e.target.value)} />

          {plan?.securpats_recommendations && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
              <p className="font-semibold">Recommandations SecurPats</p>
              <p className="mt-1 whitespace-pre-wrap">{plan.securpats_recommendations}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy || missingSql} onClick={() => void savePlan()}>Enregistrer le plan</Button>
            <Link to="/app/dispositions-deces">
              <Button type="button" variant="outline" icon={ScrollText}>Mes dispositions en cas de décès</Button>
            </Link>
            <Link to="/app/directives">
              <Button type="button" variant="outline">Volontés anticipées</Button>
            </Link>
          </div>
        </Card>

        <Card padding="lg" className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-teal-700" /> Demander un accompagnement SecurPats
          </h2>
          <p className="text-sm text-slate-600">
            Sans appel téléphonique obligatoire. Votre demande est transmise à l’équipe SecurPats.
          </p>
          <Textarea
            label="Précisez votre besoin (facultatif)"
            rows={3}
            value={supportMsg}
            disabled={missingSql}
            onChange={(e) => setSupportMsg(e.target.value)}
          />
          <Button type="button" icon={Send} disabled={busy || missingSql} onClick={() => void requestSupport()}>
            Envoyer la demande
          </Button>
        </Card>

        <Card padding="lg" className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Orientations SecurPats</h2>
          {orientations.length === 0 ? (
            <p className="text-sm text-slate-500">Aucune orientation pour le moment.</p>
          ) : (
            <ul className="space-y-3">
              {orientations.map((o) => (
                <li key={o.id} className="rounded-xl border border-slate-200 p-3 space-y-1.5 text-sm">
                  <p className="font-semibold text-slate-900">{o.org_name}</p>
                  <p className="text-slate-700 whitespace-pre-wrap">{o.solution_summary}</p>
                  <p className="text-slate-600"><span className="font-medium">Coordonnées :</span> {o.contact_info || '—'}</p>
                  <p className="text-slate-600"><span className="font-medium">Conditions :</span> {o.known_conditions || '—'}</p>
                  <p className="text-slate-600"><span className="font-medium">Démarches :</span> {o.steps_to_take || '—'}</p>
                  {o.admin_comment && <p className="text-teal-800"><span className="font-medium">Commentaire SecurPats :</span> {o.admin_comment}</p>}
                  <p className="text-xs text-slate-500">Statut : {o.status}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline" type="button" onClick={() => void markOrientation(o.id, 'viewed')}>Marquer vue</Button>
                    <Button size="sm" variant="outline" type="button" onClick={() => void markOrientation(o.id, 'confirmed')}>Confirmer</Button>
                    <Button size="sm" variant="outline" type="button" onClick={() => void markOrientation(o.id, 'declined')}>Décliner</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="lg" className="space-y-2 text-sm text-slate-600">
          <p className="font-medium text-slate-800">Rappels utiles</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Vérifiez vos référents et les informations de vos animaux.</li>
            <li>Complétez votre plan de protection et confirmez les solutions envisagées.</li>
            <li>Un rappel annuel de mise à jour vous sera proposé (colonne de suivi en base).</li>
            <li>Consultez aussi <Link className="underline text-teal-800" to="/accessibilite">Accessibilité</Link> pour agrandir les textes ou activer le contraste élevé.</li>
          </ul>
        </Card>
      </div>
    </DashboardLayout>
  )
}
