import { useState } from 'react'
import { AlertTriangle, FileText, Loader2, Phone, Shield, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { apiUrl } from '@/lib/platform'
import { getSupabase } from '@/lib/supabase/client'
import type { ProAdvanceDirectives, ProPetRescue } from '@/lib/pro/services'
import type { OwnerRescueBundle } from '@/lib/supabase/services'

type PetProps = {
  kind: 'pet'
  data: ProPetRescue
  onAlertDone?: () => void
}

type OwnerProps = {
  kind: 'owner'
  data: {
    bundle: OwnerRescueBundle
    can_trigger_alert: boolean
    advance_directives?: ProAdvanceDirectives | null
  }
  qrToken: string
  onAlertDone?: () => void
}

type Props = PetProps | OwnerProps

function ContactRow({
  label,
  name,
  phone,
  relation,
}: {
  label: string
  name?: string
  phone?: string
  relation?: string
}) {
  if (!name && !phone) return null
  return (
    <div className="flex items-start justify-between gap-3 text-sm border-b border-slate-100 pb-2 last:border-0">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="font-medium text-slate-900">{name || '—'}</p>
        {relation ? <p className="text-slate-600">{relation}</p> : null}
      </div>
      {phone ? (
        <a href={`tel:${phone}`} className="inline-flex items-center gap-1 text-brand-700 font-medium shrink-0">
          <Phone className="w-4 h-4" />
          {phone}
        </a>
      ) : null}
    </div>
  )
}

function DirectivesBlock({ directives }: { directives: ProAdvanceDirectives | null | undefined }) {
  if (!directives) {
    return (
      <section className="bg-white rounded-2xl border border-amber-200 p-5 space-y-2">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-amber-700" />
          <h2 className="font-bold text-slate-900">Directives anticipées (décès)</h2>
        </div>
        <p className="text-sm text-slate-600">
          Aucune directive signée pour ce foyer. Contactez les référents listés ci-dessous.
        </p>
      </section>
    )
  }

  return (
    <section className="bg-white rounded-2xl border border-amber-300 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <FileText className="w-5 h-5 text-amber-700" />
        <div>
          <h2 className="font-bold text-slate-900">Directives anticipées — décès du propriétaire</h2>
          <p className="text-xs text-slate-500">
            Document signé
            {directives.signed_full_name ? ` par ${directives.signed_full_name}` : ''}
            {directives.signed_at
              ? ` · ${new Date(directives.signed_at).toLocaleDateString('fr-FR')}`
              : ''}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <ContactRow
          label="Priorité 1 — à qui confier"
          name={directives.priority_name}
          phone={directives.priority_phone}
          relation={directives.priority_relation}
        />
        <ContactRow
          label="Priorité 2 — si indisponible"
          name={directives.backup_name}
          phone={directives.backup_phone}
          relation={directives.backup_relation}
        />
        <ContactRow
          label="Priorité 3 — relais"
          name={directives.tertiary_name}
          phone={directives.tertiary_phone}
          relation={directives.tertiary_relation}
        />
      </div>

      <div className="text-sm space-y-1 text-slate-700">
        <p>
          <span className="font-medium">Refuge partenaire autorisé :</span>{' '}
          {directives.allow_partner_shelter ? 'Oui' : 'Non'}
        </p>
        <p>
          <span className="font-medium">Famille d’accueil autorisée :</span>{' '}
          {directives.allow_foster_family ? 'Oui' : 'Non'}
        </p>
        {directives.people_to_notify ? (
          <p>
            <span className="font-medium">Personnes à prévenir :</span> {directives.people_to_notify}
          </p>
        ) : null}
        {directives.special_instructions ? (
          <p>
            <span className="font-medium">Consignes spéciales :</span> {directives.special_instructions}
          </p>
        ) : null}
        {directives.medication ? (
          <p>
            <span className="font-medium">Médication :</span> {directives.medication}
          </p>
        ) : null}
        {directives.feeding_habits ? (
          <p>
            <span className="font-medium">Alimentation :</span> {directives.feeding_habits}
          </p>
        ) : null}
        {directives.daily_habits ? (
          <p>
            <span className="font-medium">Habitudes :</span> {directives.daily_habits}
          </p>
        ) : null}
        {directives.veterinarian_info ? (
          <p>
            <span className="font-medium">Vétérinaire :</span> {directives.veterinarian_info}
          </p>
        ) : null}
      </div>
    </section>
  )
}

export function ProRescueFiche(props: Props) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const canAlert =
    props.kind === 'pet' ? props.data.can_trigger_alert : props.data.can_trigger_alert

  const directives =
    props.kind === 'pet' ? props.data.advance_directives : props.data.advance_directives

  const triggerAlert = async () => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const session = await getSupabase().auth.getSession()
      const accessToken = session.data.session?.access_token
      if (!accessToken) {
        setError('Session expirée. Reconnectez-vous.')
        setBusy(false)
        return
      }

      const body =
        props.kind === 'pet'
          ? {
              action: 'trigger',
              source: 'pro',
              petId: props.data.pet.id,
              description: 'Alerte déclenchée par un professionnel habilité (fiche QR).',
            }
          : {
              action: 'trigger',
              source: 'pro',
              ownerQrToken: props.qrToken,
              description: 'Alerte déclenchée par un professionnel habilité (QR foyer).',
            }

      const res = await fetch(apiUrl('/api/emergency/alert'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(body),
      })
      const payload = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean }
      if (!res.ok) {
        setError(payload.error || 'Échec du déclenchement')
        setBusy(false)
        return
      }
      setMessage('Alerte envoyée aux référents. Action journalisée.')
      setConfirming(false)
      props.onAlertDone?.()
    } catch {
      setError('Erreur réseau')
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-slate-900 text-white py-4 px-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Shield className="w-6 h-6 flex-shrink-0" />
          <div>
            <p className="font-bold">Fiche professionnelle SécurPats</p>
            <p className="text-sm text-slate-300">Consultation authentifiée — accès journalisé</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {props.kind === 'pet' ? (
          <>
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{props.data.pet.name}</h1>
              <p className="text-sm text-slate-600">
                {props.data.pet.species}
                {props.data.pet.breed ? ` · ${props.data.pet.breed}` : ''}
                {props.data.pet.sex ? ` · ${props.data.pet.sex}` : ''}
              </p>
              {props.data.owner && (
                <p className="text-sm text-slate-700">
                  Propriétaire : {props.data.owner.first_name} {props.data.owner.last_name}
                  {props.data.owner.phone ? ` — ${props.data.owner.phone}` : ''}
                </p>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
              <h2 className="font-bold text-slate-900">Consignes</h2>
              <p>
                <span className="font-medium">Allergies :</span> {props.data.pet.allergies || '—'}
              </p>
              <p>
                <span className="font-medium">Traitements :</span> {props.data.pet.treatments || '—'}
              </p>
              <p>
                <span className="font-medium">Alimentation :</span> {props.data.pet.diet || '—'}
              </p>
              <p>
                <span className="font-medium">Instructions :</span>{' '}
                {props.data.pet.special_instructions || '—'}
              </p>
              <p>
                <span className="font-medium">Vétérinaire :</span>{' '}
                {[props.data.pet.vet_name, props.data.pet.vet_phone, props.data.pet.vet_address]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </p>
            </section>

            <DirectivesBlock directives={directives} />

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-slate-700" />
                <h2 className="font-bold text-slate-900">Référents à contacter</h2>
              </div>
              {props.data.referents.length === 0 ? (
                <p className="text-sm text-slate-500">Aucun référent enregistré.</p>
              ) : (
                props.data.referents.map((r, i) => (
                  <div
                    key={`${r.phone}-${i}`}
                    className="flex items-start justify-between gap-3 text-sm border-b border-slate-100 pb-2 last:border-0"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        #{r.priority} {r.first_name} {r.last_name}
                      </p>
                      <p className="text-slate-600">{r.email}</p>
                    </div>
                    {r.phone && (
                      <a
                        href={`tel:${r.phone}`}
                        className="inline-flex items-center gap-1 text-brand-700 font-medium"
                      >
                        <Phone className="w-4 h-4" />
                        {r.phone}
                      </a>
                    )}
                  </div>
                ))
              )}
            </section>
          </>
        ) : (
          <>
            <section className="bg-white rounded-2xl border border-slate-200 p-5">
              <h1 className="text-2xl font-extrabold text-slate-900">
                Foyer {props.data.bundle.owner.first_name} {props.data.bundle.owner.last_name}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {props.data.bundle.pets.length} animal
                {props.data.bundle.pets.length > 1 ? 'aux' : ''}
              </p>
            </section>

            <DirectivesBlock directives={directives} />

            {props.data.bundle.pets.map(pet => (
              <section
                key={pet.qr_token || pet.name}
                className="bg-white rounded-2xl border border-slate-200 p-5 text-sm space-y-1"
              >
                <h2 className="font-bold text-lg text-slate-900">{pet.name}</h2>
                <p className="text-slate-600">
                  {pet.species}
                  {pet.breed ? ` · ${pet.breed}` : ''}
                </p>
                <p>
                  <span className="font-medium">Allergies :</span> {pet.allergies || '—'}
                </p>
                <p>
                  <span className="font-medium">Traitements :</span> {pet.treatments || '—'}
                </p>
                <p>
                  <span className="font-medium">Consignes :</span> {pet.special_instructions || '—'}
                </p>
              </section>
            ))}

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-slate-700" />
                <h2 className="font-bold text-slate-900">Référents à contacter</h2>
              </div>
              {props.data.bundle.referents.map((r, i) => (
                <div key={`${r.phone}-${i}`} className="flex justify-between gap-2">
                  <span>
                    #{r.priority} {r.first_name} {r.last_name}
                  </span>
                  {r.phone && (
                    <a href={`tel:${r.phone}`} className="text-brand-700">
                      {r.phone}
                    </a>
                  )}
                </div>
              ))}
            </section>
          </>
        )}

        {canAlert && (
          <section className="bg-white rounded-2xl border border-red-200 p-5 space-y-3">
            <div className="flex gap-2 items-start">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-900">Déclencher l’alerte référents</p>
                <p className="text-sm text-slate-600 mt-1">
                  Envoie un email aux référents du foyer. Confirmation explicite + 2FA obligatoires.
                  Action journalisée.
                </p>
              </div>
            </div>
            {!confirming ? (
              <Button variant="danger" onClick={() => setConfirming(true)}>
                Déclencher l’alerte
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium text-red-800">
                  Confirmez-vous l’envoi aux référents ?
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" disabled={busy} onClick={() => void triggerAlert()}>
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Oui, envoyer l’alerte'}
                  </Button>
                  <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
                    Annuler
                  </Button>
                </div>
              </div>
            )}
          </section>
        )}

        {error && <p className="text-sm text-red-700">{error}</p>}
        {message && <p className="text-sm text-emerald-700">{message}</p>}

        <p className="text-center text-xs text-slate-400 py-2">
          Urgence humaine : 18 / 112 — SécurPats n’est pas un service de secours.
        </p>
      </div>
    </div>
  )
}
