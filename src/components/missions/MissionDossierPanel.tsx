import { useEffect, useState } from 'react'
import { Phone } from 'lucide-react'
import { fetchAssignedMissionDossier, type MissionDossier } from '@/lib/missions/dossier'

function line(value?: string | null) {
  const text = value?.trim()
  return text || 'Non renseigné'
}

export function MissionDossierPanel({
  kind,
  missionId,
  unlocked,
}: {
  kind: 'classic' | 'care'
  missionId: string
  unlocked: boolean
}) {
  const [dossier, setDossier] = useState<MissionDossier | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!unlocked) {
      setDossier(null)
      setError('')
      return
    }
    let cancelled = false
    void fetchAssignedMissionDossier(kind, missionId).then((result) => {
      if (cancelled) return
      setDossier(result.dossier)
      setError(result.error || '')
    })
    return () => {
      cancelled = true
    }
  }, [kind, missionId, unlocked])

  if (!unlocked) {
    return (
      <p className="text-xs text-slate-500">
        Les coordonnées du référent, l’accès au domicile et la fiche des animaux sont communiqués après acceptation.
      </p>
    )
  }

  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!dossier) return <p className="text-sm text-slate-500">Chargement du dossier d’intervention…</p>

  const referentName = [dossier.referent?.first_name, dossier.referent?.last_name].filter(Boolean).join(' ')
    || [dossier.owner?.first_name, dossier.owner?.last_name].filter(Boolean).join(' ')
  const referentPhone = dossier.referent?.phone || dossier.owner?.phone

  return (
    <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 space-y-3 text-sm">
      <p className="font-semibold text-slate-900">Dossier d’intervention</p>
      <div>
        <p className="text-xs uppercase tracking-wide text-slate-500">Référent concerné</p>
        <p className="font-medium text-slate-900">{line(referentName)}</p>
        {referentPhone ? (
          <a href={`tel:${referentPhone}`} className="inline-flex items-center gap-1 text-brand-700 font-medium">
            <Phone className="w-4 h-4" />
            {referentPhone}
          </a>
        ) : (
          <p>Téléphone non renseigné</p>
        )}
      </div>
      <div>
        <p className="text-xs uppercase tracking-wide text-slate-500">Adresse d’intervention</p>
        <p>{line(dossier.intervention_address || dossier.referent?.address || dossier.owner?.address)}</p>
      </div>
      <div>
        <p className="text-xs uppercase tracking-wide text-slate-500">Accès au domicile</p>
        <p className="whitespace-pre-line">{line(dossier.owner?.home_access_notes)}</p>
      </div>
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-slate-500">Animaux à prendre en charge</p>
        {dossier.pets.length === 0 ? (
          <p>Aucun animal détaillé.</p>
        ) : (
          dossier.pets.map((pet) => (
            <div key={pet.id} className="rounded-lg bg-white border border-slate-100 p-3 space-y-1">
              <p className="font-medium text-slate-900">
                {pet.name}
                {[pet.species, pet.breed, pet.sex].filter(Boolean).length
                  ? ` · ${[pet.species, pet.breed, pet.sex].filter(Boolean).join(' · ')}`
                  : ''}
              </p>
              <p>Allergies : {line(pet.allergies)}</p>
              <p>Traitements : {line(pet.treatments)}</p>
              <p>Alimentation : {line(pet.diet)}</p>
              <p>Consignes de soins : {line(pet.special_instructions)}</p>
              <p>
                Vétérinaire : {line([pet.vet_name, pet.vet_phone, pet.vet_address].filter(Boolean).join(' · '))}
              </p>
            </div>
          ))
        )}
      </div>
      {dossier.care_notes ? (
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Informations complémentaires</p>
          <p className="whitespace-pre-line">{dossier.care_notes}</p>
        </div>
      ) : null}
    </div>
  )
}
