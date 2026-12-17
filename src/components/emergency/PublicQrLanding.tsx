import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Phone, ShieldCheck, Flag, Dog, Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Urgence114Notice } from '@/components/a11y/Urgence114Notice'
import type { PublicOwnerPetSummary } from '@/types'
import { EMERGENCY_SITUATIONS, type EmergencySituationId } from '@/lib/emergency/situations'

type Props = {
  kind: 'pet' | 'owner'
  /** Prénom animal uniquement (jamais de coordonnées). */
  displayName?: string
  petsCount?: number
  pets?: PublicOwnerPetSummary[]
  /** Lien vers le formulaire de signalement (Priorité 2). */
  reportPath: string
}

/**
 * Page publique au scan QR.
 * QR foyer : sélection visuelle multi-animaux (PDF cliente).
 */
export function PublicQrLanding({ kind, displayName, petsCount, pets = [], reportPath }: Props) {
  const navigate = useNavigate()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [mode, setMode] = useState<'pick' | 'all' | 'unknown'>('pick')
  const [situationId, setSituationId] = useState<EmergencySituationId>('accident')

  const situation = useMemo(
    () => EMERGENCY_SITUATIONS.find(s => s.id === situationId) ?? EMERGENCY_SITUATIONS[2],
    [situationId],
  )

  const togglePet = (id: string) => {
    setMode('pick')
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const applySituationDefault = (id: EmergencySituationId) => {
    setSituationId(id)
    const s = EMERGENCY_SITUATIONS.find(x => x.id === id)
    if (!s) return
    if (s.defaultSelection === 'all') {
      setMode('all')
      setSelectedIds(pets.map(p => p.id))
    } else if (s.defaultSelection === 'unknown') {
      setMode('unknown')
      setSelectedIds([])
    } else {
      setMode('pick')
    }
  }

  const continueReport = () => {
    const params = new URLSearchParams()
    params.set('situation', situationId)
    if (mode === 'all') params.set('pets', 'all')
    else if (mode === 'unknown') params.set('pets', 'unknown')
    else if (selectedIds.length) params.set('pets', selectedIds.join(','))
    const sep = reportPath.includes('?') ? '&' : '?'
    navigate(`${reportPath}${sep}${params.toString()}`)
  }

  const canContinue =
    kind !== 'owner' ||
    mode === 'all' ||
    mode === 'unknown' ||
    selectedIds.length > 0 ||
    pets.length === 0

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="bg-brand-700 text-white py-4 px-4">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 flex-shrink-0" />
          <div>
            <p className="font-bold">QR SécurPats reconnu</p>
            <p className="text-sm text-brand-100">Protection animale — accès public limité</p>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto p-4 space-y-4">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex gap-3">
          <Phone className="w-6 h-6 text-amber-700 flex-shrink-0 mt-0.5" aria-hidden />
          <div className="text-sm text-amber-950">
            <p className="font-bold mb-1">Urgence humaine ?</p>
            <p>
              Appelez immédiatement les secours au <strong>18</strong> ou au <strong>112</strong>.
              SécurPats n&apos;est pas un service de secours.
            </p>
          </div>
        </div>

        <Urgence114Notice />

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 text-center space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Scan validé</p>
          {kind === 'pet' ? (
            <>
              <h1 className="text-2xl font-extrabold text-slate-900">
                {displayName ? `Animal protégé : ${displayName}` : 'Animal protégé SécurPats'}
              </h1>
              <p className="text-sm text-slate-600">
                Les informations privées (référents, adresse, consignes) ne sont pas affichées sur cette page publique.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-extrabold text-slate-900">Foyer protégé SécurPats</h1>
              <p className="text-sm text-slate-600">
                {typeof petsCount === 'number'
                  ? `${petsCount} animal${petsCount > 1 ? 'aux' : ''} enregistré${petsCount > 1 ? 's' : ''}.`
                  : 'QR foyer reconnu.'}{' '}
                Identifiez l&apos;animal concerné grâce aux photos et signes distinctifs.
              </p>
            </>
          )}
        </div>

        {kind === 'owner' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div>
              <p className="font-bold text-slate-900">Type d&apos;urgence</p>
              <p className="text-xs text-slate-500 mt-1">{situation.hint}</p>
            </div>
            <div className="grid gap-2">
              {EMERGENCY_SITUATIONS.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applySituationDefault(s.id)}
                  className={`text-left px-3 py-2 rounded-xl border text-sm transition-colors ${
                    situationId === s.id
                      ? 'border-brand-500 bg-brand-50 text-brand-900 font-medium'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {pets.length > 0 && (
              <>
                <p className="font-bold text-slate-900 pt-2">
                  Quel(s) animal(aux) est (sont) concerné(s) ?
                </p>
                <div className="space-y-2">
                  {pets.map(pet => {
                    const checked = mode === 'all' || selectedIds.includes(pet.id)
                    const thumb = pet.photo || pet.photoProfile
                    return (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => togglePet(pet.id)}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                          checked ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {thumb ? (
                          <img src={thumb} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                            <Dog className="w-6 h-6 text-slate-400" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-900">
                            {pet.name}
                            {pet.spCode ? <span className="text-brand-700"> — {pet.spCode}</span> : null}
                          </p>
                          <p className="text-xs text-slate-500">
                            {[pet.sex, pet.ageLabel].filter(Boolean).join(' · ')}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5 truncate">
                            {pet.distinctiveMarks || pet.color || pet.species}
                          </p>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                            checked ? 'bg-brand-600 border-brand-600 text-white' : 'border-slate-300'
                          }`}
                        >
                          {checked ? <Check className="w-3 h-3" /> : null}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('all')
                      setSelectedIds(pets.map(p => p.id))
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-sm ${
                      mode === 'all' ? 'border-brand-500 bg-brand-50 font-medium' : 'border-slate-200'
                    }`}
                  >
                    Tous les animaux sont concernés
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('unknown')
                      setSelectedIds([])
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-sm ${
                      mode === 'unknown' ? 'border-brand-500 bg-brand-50 font-medium' : 'border-slate-200'
                    }`}
                  >
                    Impossible d&apos;identifier l&apos;animal
                  </button>
                </div>
              </>
            )}

            <Button className="w-full" icon={Flag} onClick={continueReport} disabled={!canContinue}>
              Sélectionner les animaux
            </Button>
            <p className="text-xs text-slate-500 text-center">
              Ne bloquez jamais un signalement : l&apos;option « impossible d&apos;identifier » reste toujours dispo.
            </p>
          </div>
        )}

        {kind === 'pet' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <Flag className="w-6 h-6 text-brand-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-900">Signaler une situation</p>
                <p className="text-sm text-slate-600 mt-1">
                  Vous pouvez déposer un signalement. Il sera classé « à vérifier » — aucun envoi automatique
                  aux référents depuis un scan anonyme.
                </p>
              </div>
            </div>
            <Link to={reportPath}>
              <Button className="w-full" icon={Flag}>
                Signaler une situation
              </Button>
            </Link>
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex gap-3 text-sm text-slate-600">
          <AlertTriangle className="w-5 h-5 text-slate-500 flex-shrink-0 mt-0.5" />
          <div>
            <p>
              Les professionnels habilités disposent d&apos;un accès sécurisé distinct (compte nominatif + 2FA).
              Aucun bouton « Je suis pompier » n&apos;ouvre la fiche complète.
            </p>
            <Link to="/pro/connexion" className="inline-flex mt-2 font-medium text-brand-700 underline">
              Connexion professionnel habilité
            </Link>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 py-2">SécurPats — Protection animale d&apos;urgence</p>
      </div>
    </div>
  )
}
