import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { FileText, Loader2, PawPrint, Phone, Shield, Users } from 'lucide-react'
import { fetchReferentRescueFiche, type ReferentRescueFiche } from '@/lib/emergency/alert'
import type { ProAdvanceDirectives } from '@/lib/pro/services'

function valueOrDash(value?: string | number | null) {
  if (value === 0) return '0'
  if (value == null) return 'Non renseigné'
  const text = String(value).trim()
  return text || 'Non renseigné'
}

function formatBirthDate(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('fr-FR')
}

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <p>
      <span className="font-medium">{label} :</span> {valueOrDash(value)}
    </p>
  )
}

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

function DirectivesBlock({ directives }: { directives: ProAdvanceDirectives | null }) {
  if (!directives) {
    return (
      <section className="bg-white rounded-2xl border border-amber-200 p-5 space-y-2">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-amber-700" />
          <h2 className="font-bold text-slate-900">Directives du propriétaire</h2>
        </div>
        <p className="text-sm text-slate-600">Aucune directive signée n’est enregistrée pour cet animal.</p>
      </section>
    )
  }

  return (
    <section className="bg-white rounded-2xl border border-amber-300 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <FileText className="w-5 h-5 text-amber-700" />
        <div>
          <h2 className="font-bold text-slate-900">Directives du propriétaire</h2>
          <p className="text-xs text-slate-500">
            Document signé
            {directives.signed_full_name ? ` par ${directives.signed_full_name}` : ''}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <ContactRow
          label="Priorité 1"
          name={directives.priority_name}
          phone={directives.priority_phone}
          relation={directives.priority_relation}
        />
        <ContactRow
          label="Priorité 2"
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
        <InfoRow label="Refuge partenaire autorisé" value={directives.allow_partner_shelter ? 'Oui' : 'Non'} />
        <InfoRow label="Famille d’accueil autorisée" value={directives.allow_foster_family ? 'Oui' : 'Non'} />
        <InfoRow label="Personnes à prévenir" value={directives.people_to_notify} />
        <InfoRow label="Consignes spéciales" value={directives.special_instructions} />
        <InfoRow label="Médication" value={directives.medication} />
        <InfoRow label="Alimentation" value={directives.feeding_habits} />
        <InfoRow label="Habitudes" value={directives.daily_habits} />
        <InfoRow label="Vétérinaire" value={directives.veterinarian_info} />
      </div>
    </section>
  )
}

export default function EmergencyRescueFichePage() {
  const { token } = useParams()
  const [fiche, setFiche] = useState<ReferentRescueFiche | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Lien invalide ou expiré')
      return
    }
    fetchReferentRescueFiche(token).then(result => {
      if (result.ok) setFiche(result.data)
      else setError(result.error)
      setLoading(false)
    })
  }, [token])

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-brand-500 animate-spin" />
      </div>
    )
  }

  if (!fiche) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center">
          <PawPrint className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-900">Fiche indisponible</h1>
          <p className="text-slate-500 mt-2">{error || 'Ce lien n’existe pas ou a expiré.'}</p>
        </div>
      </div>
    )
  }

  const pet = fiche.pet
  const vetLine = [pet.vet_name, pet.vet_phone, pet.vet_address].filter(Boolean).join(' · ')
  const habits = [pet.special_instructions, fiche.advance_directives?.daily_habits].filter(Boolean).join(' · ')
  const feeding = [pet.diet, fiche.advance_directives?.feeding_habits].filter(Boolean).join(' · ')
  const treatments = [pet.treatments, fiche.advance_directives?.medication].filter(Boolean).join(' · ')

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-red-600 text-white py-4 px-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Shield className="w-6 h-6 flex-shrink-0" />
          <div>
            <p className="font-bold">SÉCURPATS — FICHE DE SECOURS</p>
            <p className="text-sm text-red-100">Urgence confirmée · réservée au référent</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {fiche.description ? (
          <section className="bg-red-50 border border-red-100 rounded-2xl p-5 text-sm text-red-900">
            <p className="font-semibold mb-1">Situation</p>
            <p>{fiche.description}</p>
            {fiche.confirmedBy ? (
              <p className="mt-2 text-red-800">Urgence confirmée par {fiche.confirmedBy}.</p>
            ) : null}
          </section>
        ) : null}

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-start gap-4">
            {pet.photo ? (
              <img
                src={pet.photo}
                alt={pet.name}
                className="w-20 h-20 rounded-2xl object-cover border border-slate-200"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-slate-100 flex items-center justify-center">
                <PawPrint className="w-8 h-8 text-slate-400" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">{pet.name}</h1>
              <p className="text-sm text-slate-600">
                {[pet.species, pet.breed, pet.sex].filter(Boolean).join(' · ') || 'Animal'}
              </p>
              {pet.sp_code ? <p className="text-sm font-medium text-brand-700 mt-1">{pet.sp_code}</p> : null}
            </div>
          </div>
          {fiche.owner ? (
            <p className="text-sm text-slate-700">
              Propriétaire : {fiche.owner.first_name} {fiche.owner.last_name}
              {fiche.owner.phone ? (
                <>
                  {' — '}
                  <a href={`tel:${fiche.owner.phone}`} className="text-brand-700 font-medium">
                    {fiche.owner.phone}
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
          <h2 className="font-bold text-slate-900">Informations</h2>
          <InfoRow label="Espèce" value={pet.species} />
          <InfoRow label="Race" value={pet.breed} />
          <InfoRow label="Sexe" value={pet.sex} />
          <InfoRow label="Date de naissance" value={formatBirthDate(pet.birth_date)} />
          <InfoRow label="Poids" value={pet.weight != null ? `${pet.weight} kg` : ''} />
          <InfoRow label="Couleur" value={pet.color} />
          <InfoRow label="Signes distinctifs" value={pet.distinctive_marks} />
          <InfoRow label="Identification" value={pet.identification_number} />
          <InfoRow label="Allergies" value={pet.allergies} />
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
          <h2 className="font-bold text-slate-900">Habitudes</h2>
          <p className="text-slate-700">{valueOrDash(habits)}</p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
          <h2 className="font-bold text-slate-900">Alimentation</h2>
          <p className="text-slate-700">{valueOrDash(feeding)}</p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
          <h2 className="font-bold text-slate-900">Traitements</h2>
          <p className="text-slate-700">{valueOrDash(treatments)}</p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
          <h2 className="font-bold text-slate-900">Vétérinaire</h2>
          <p className="text-slate-700">{valueOrDash(vetLine || fiche.advance_directives?.veterinarian_info)}</p>
          {pet.vet_phone ? (
            <a href={`tel:${pet.vet_phone}`} className="inline-flex items-center gap-1 text-brand-700 font-medium">
              <Phone className="w-4 h-4" />
              {pet.vet_phone}
            </a>
          ) : null}
        </section>

        <DirectivesBlock directives={fiche.advance_directives} />

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-slate-700" />
            <h2 className="font-bold text-slate-900">Référents à contacter</h2>
          </div>
          {fiche.referents.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun référent enregistré.</p>
          ) : (
            fiche.referents.map((r, i) => (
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
                {r.phone ? (
                  <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 text-brand-700 font-medium">
                    <Phone className="w-4 h-4" />
                    {r.phone}
                  </a>
                ) : null}
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  )
}
