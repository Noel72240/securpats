import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Briefcase, Car, CheckCircle2, Clock3, FileText, Home, MapPin, PawPrint, Upload,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { CommunePicker } from '@/components/partner/CommunePicker'
import { PartnerAvailabilityCalendar } from '@/components/partner/PartnerAvailabilityCalendar'
import { Badge, Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAnimalPartner } from '@/hooks/useAnimalPartner'
import {
  fetchActivePartnerTariff,
  fetchPartnerMissions,
} from '@/lib/partner/api'
import {
  claimCareMission,
  hideCareMissionLocally,
  updateCareMissionAsAssignee,
} from '@/lib/partner/care-mission-claim'
import {
  IMMEDIATE_MODE_OPTIONS,
  PARTNER_SERVICE_OPTIONS,
  PARTNER_SPECIES_OPTIONS,
  type AnimalPartnerMission,
  type PartnerImmediateMode,
  type PartnerMissionStatus,
  type PartnerTariffSchedule,
} from '@/lib/partner/types'
import { RADIUS_OPTIONS } from '@/lib/caregiver/form'
import { uploadPartnerDocFile } from '@/lib/supabase/uploads'
import { TransportQuestionnaireFields } from '@/components/pro/TransportQuestionnaireFields'
import { MissionDossierPanel } from '@/components/missions/MissionDossierPanel'
import {
  EMPTY_TRANSPORT_QUESTIONNAIRE,
  type TransportDocKey,
  type TransportQuestionnaire,
} from '@/lib/pro/transport-questionnaire'
import { cn } from '@/lib/utils'
import { changeOwnPassword } from '@/lib/auth/password-reset'
import { useApp } from '@/contexts/AppContext'

const STATUS_LABEL: Record<PartnerMissionStatus, string> = {
  pending: 'En attente de prise en charge',
  proposed: 'Proposée',
  accepted: 'Acceptée',
  refused: 'Refusée',
  in_progress: 'En cours',
  animal_secured: 'Animal sécurisé',
  completed: 'Terminée',
  cancelled: 'Annulée',
}

function PartnerGate({ children, title }: { children: React.ReactNode; title: string }) {
  const { partner, loading, currentUser } = useAnimalPartner()
  if (loading) {
    return (
      <DashboardLayout variant="partner" title={title}>
        <p className="text-sm text-slate-500">Chargement…</p>
      </DashboardLayout>
    )
  }
  if (!currentUser) return <Navigate to="/partenaire/connexion" replace />
  if (!partner) return <Navigate to="/partenaire" replace />
  return <>{children}</>
}

function Flash({ msg, err }: { msg: string; err: string }) {
  if (!msg && !err) return null
  return (
    <div
      className={cn(
        'rounded-xl px-4 py-3 text-sm border',
        err ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-900',
      )}
    >
      {err || msg}
    </div>
  )
}

const HIGHLIGHT_SERVICES = [
  { id: 'home_visit', label: 'Visite à domicile', icon: Home },
  { id: 'emergency_board', label: 'Garde d’urgence', icon: AlertTriangle },
  { id: 'transport', label: 'Transport animal', icon: Car },
] as const

function PartnerDashboardInner() {
  const { partner, save } = useAnimalPartner()
  const [missions, setMissions] = useState<AnimalPartnerMission[]>([])
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!partner) return
    void fetchPartnerMissions(partner.id).then((r) => {
      setMissions(r.list)
      if (r.error) setErr(r.error)
    })
  }, [partner])

  if (!partner) return null

  const pending = missions.filter((m) => m.status === 'pending' || m.status === 'proposed').length
  const active = missions.filter((m) =>
    ['accepted', 'in_progress', 'animal_secured'].includes(m.status),
  ).length

  const setMode = async (mode: PartnerImmediateMode) => {
    setErr('')
    setMsg('')
    const expires =
      mode === 'immediate'
        ? new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString()
        : null
    const error = await save({ immediateMode: mode, immediateExpiresAt: expires })
    if (error) setErr(error)
    else {
      setMsg(
        mode === 'immediate'
          ? 'Statut immédiat activé (expire dans ~4 h — à renouveler).'
          : 'Statut mis à jour.',
      )
    }
  }

  const toggleService = (id: string) => {
    const next = partner.services.includes(id)
      ? partner.services.filter((x) => x !== id)
      : [...partner.services, id]
    void save({ services: next }).then((error) => {
      if (error) setErr(error)
      else setMsg('Prestations mises à jour.')
    })
  }

  return (
    <DashboardLayout variant="partner" title="Espace partenaire animalier">
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <PawPrint className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Espace partenaire animalier</h2>
            <p className="text-sm text-slate-600">
              {partner.companyName}
              {partner.homeCommune?.label || partner.city
                ? ` · ${partner.homeCommune?.label || partner.city}`
                : ''}
              {partner.pilotPartner ? ' · Pilote' : ''}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Indiquez vos disponibilités pour recevoir des missions, gérez vos zones et acceptez les
              propositions.
            </p>
          </div>
        </div>

        <Flash msg={msg} err={err} />

        <div className="grid sm:grid-cols-3 gap-3">
          <Link to="/partenaire/missions?tab=propositions">
            <Card className="text-center hover:border-teal-300 transition-colors">
              <p className="text-2xl font-bold text-slate-900">{pending}</p>
              <p className="text-sm text-slate-500">Propositions</p>
            </Card>
          </Link>
          <Link to="/partenaire/missions?tab=en-cours">
            <Card className="text-center hover:border-teal-300 transition-colors">
              <p className="text-2xl font-bold text-slate-900">{active}</p>
              <p className="text-sm text-slate-500">Missions en cours</p>
            </Card>
          </Link>
          <Link to="/partenaire/zones">
            <Card className="text-center hover:border-teal-300 transition-colors">
              <p className="text-2xl font-bold text-slate-900">{partner.interventionCommunes.length}</p>
              <p className="text-sm text-slate-500">Communes</p>
            </Card>
          </Link>
        </div>

        <Card padding="lg" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-slate-900">Calendrier de disponibilités</h3>
              <p className="text-sm text-slate-500">
                Cliquez un jour pour basculer : disponible, à confirmer, indisponible.
              </p>
            </div>
            <Link to="/partenaire/disponibilites" className="text-sm font-semibold text-teal-700 hover:underline">
              Vue détaillée
            </Link>
          </div>
          <PartnerAvailabilityCalendar
            compact
            value={partner.availabilityCalendar}
            disabled={Boolean(partner.suspendedAt)}
            onChange={(availabilityCalendar) => {
              void save({ availabilityCalendar }).then((error) => {
                if (error) setErr(error)
                else setMsg('Calendrier enregistré.')
              })
            }}
          />
        </Card>

        <div className="grid lg:grid-cols-2 gap-4">
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900">Mes zones d’intervention</h3>
              <Link to="/partenaire/zones" className="text-sm font-semibold text-teal-700 hover:underline">
                Modifier
              </Link>
            </div>
            {partner.interventionCommunes.length === 0 ? (
              <p className="text-sm text-slate-500">
                Aucune commune renseignée. Ajoutez vos zones pour recevoir des missions près de chez vous.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {partner.interventionCommunes.map((c) => (
                  <span
                    key={`${c.insee}-${c.postalCode}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 text-teal-900 border border-teal-200 px-3 py-1 text-sm font-medium"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {c.label}
                  </span>
                ))}
              </div>
            )}
          </Card>

          <Card padding="lg" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900">Missions</h3>
              <Link to="/partenaire/prestations" className="text-sm font-semibold text-teal-700 hover:underline">
                Toutes les prestations
              </Link>
            </div>
            <div className="space-y-2">
              {HIGHLIGHT_SERVICES.map((s) => {
                const activeSvc = partner.services.includes(s.id)
                const Icon = s.icon
                const rate = partner.serviceRates?.[s.id]
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={Boolean(partner.suspendedAt)}
                    onClick={() => toggleService(s.id)}
                    className={cn(
                      'w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                      activeSvc
                        ? 'border-teal-300 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                    )}
                  >
                    <span className={cn(
                      'w-9 h-9 rounded-xl flex items-center justify-center',
                      activeSvc ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-500',
                    )}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold">{s.label}</span>
                      {rate && (
                        <span className="block text-xs text-teal-800 font-medium tabular-nums">{rate}</span>
                      )}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {activeSvc ? 'Activé' : 'Désactivé'}
                    </span>
                  </button>
                )
              })}
            </div>
            <Link to="/partenaire/prestations" className="inline-block text-sm font-semibold text-teal-700 hover:underline">
              Gérer tous les tarifs →
            </Link>
          </Card>
        </div>

        <Card padding="lg" className="space-y-3">
          <h3 className="font-semibold text-slate-900">Disponibilité immédiate</h3>
          <p className="text-xs text-slate-500">
            Une disponibilité n’est pas un accord contractuel. Le statut immédiat expire après quelques heures.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            {IMMEDIATE_MODE_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={Boolean(partner.suspendedAt)}
                onClick={() => void setMode(o.id)}
                className={cn(
                  'flex-1 text-left px-3 py-2.5 rounded-xl text-sm font-semibold border',
                  partner.immediateMode === o.id
                    ? 'bg-teal-800 text-white border-teal-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300',
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={partner.acceptUrgent}
                onChange={(e) => void save({ acceptUrgent: e.target.checked })}
              />
              Recevoir les demandes urgentes
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={partner.acceptNight}
                onChange={(e) => void save({ acceptNight: e.target.checked })}
              />
              Interventions de nuit
            </label>
          </div>
        </Card>

        <div className="grid sm:grid-cols-2 gap-3">
          <Link to="/partenaire/missions?tab=propositions">
            <Button className="w-full" icon={Briefcase}>Voir les propositions</Button>
          </Link>
          <Link to="/partenaire/disponibilites">
            <Button className="w-full" variant="outline" icon={Clock3}>Ouvrir le calendrier</Button>
          </Link>
        </div>
      </div>
    </DashboardLayout>
  )
}

export function PartnerDashboardPage() {
  return (
    <PartnerGate title="Accueil">
      <PartnerDashboardInner />
    </PartnerGate>
  )
}

function MissionsList({ filter }: { filter: 'proposals' | 'active' | 'history' }) {
  const { partner } = useAnimalPartner()
  const [missions, setMissions] = useState<AnimalPartnerMission[]>([])
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!partner) return
    void fetchPartnerMissions(partner.id).then((r) => {
      setMissions(r.list)
      setErr(r.error || '')
    })
  }, [partner])

  const list = useMemo(() => {
    if (filter === 'proposals') {
      return missions.filter((m) => m.status === 'pending' || m.status === 'proposed')
    }
    if (filter === 'active') {
      return missions.filter((m) =>
        ['accepted', 'in_progress', 'animal_secured'].includes(m.status),
      )
    }
    return missions.filter((m) => ['completed', 'cancelled', 'refused'].includes(m.status))
  }, [missions, filter])

  const setMission = async (id: string, status: PartnerMissionStatus) => {
    setErr('')
    const current = missions.find((m) => m.id === id)
    if (status === 'accepted') {
      const { mission, error } = await claimCareMission(id)
      if (error) {
        setErr(error)
        return
      }
      if (mission) setMissions((prev) => prev.map((m) => (m.id === id ? mission : m)))
      return
    }
    if (status === 'refused' && current && !current.partnerId && current.status === 'pending') {
      hideCareMissionLocally(id)
      setMissions((prev) => prev.filter((m) => m.id !== id))
      return
    }
    const { mission, error } = await updateCareMissionAsAssignee(id, status)
    if (error) {
      setErr(error)
      return
    }
    if (mission) setMissions((prev) => prev.map((m) => (m.id === id ? mission : m)))
  }

  return (
    <div className="space-y-4">
      {err && <Flash msg="" err={err} />}
      {list.length === 0 ? (
        <p className="text-sm text-slate-500">Aucune mission dans cette liste.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={m.id} className="rounded-xl border border-slate-100 p-4 bg-white space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Badge>{STATUS_LABEL[m.status]}</Badge>
                  <p className="mt-2 font-semibold text-slate-900">
                    {m.motif || 'Mission'}
                  </p>
                  <p className="text-sm text-slate-600">
                    {[
                      m.animalsLabel,
                      m.ownerLabel,
                      ['accepted', 'in_progress', 'animal_secured', 'completed'].includes(m.status) ? m.locationText : '',
                      m.durationLabel,
                    ].filter(Boolean).join(' · ') || 'Détails à confirmer'}
                  </p>
                  {m.extraNotes && ['accepted', 'in_progress', 'animal_secured', 'completed'].includes(m.status) ? (
                    <p className="text-sm text-slate-500">{m.extraNotes}</p>
                  ) : null}
                  <MissionDossierPanel
                    kind="care"
                    missionId={m.id}
                    unlocked={['accepted', 'in_progress', 'animal_secured', 'completed'].includes(m.status)}
                  />
                </div>
                <p className="text-sm text-slate-600 tabular-nums">
                  {m.estimatedCostEuros != null ? `Est. ${m.estimatedCostEuros} €` : 'Tarif à convenir'}
                  {m.spendingCapEuros != null ? ` · max ${m.spendingCapEuros} €` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(m.status === 'pending' || m.status === 'proposed') && (
                  <>
                    <Button size="sm" onClick={() => void setMission(m.id, 'accepted')}>
                      Accepter
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void setMission(m.id, 'refused')}>
                      Refuser la mission
                    </Button>
                  </>
                )}
                {m.status === 'accepted' && (
                  <Button size="sm" onClick={() => void setMission(m.id, 'in_progress')}>
                    Démarrer
                  </Button>
                )}
                {m.status === 'in_progress' && (
                  <Button size="sm" onClick={() => void setMission(m.id, 'animal_secured')}>
                    Animal sécurisé
                  </Button>
                )}
                {m.status === 'animal_secured' && (
                  <Button size="sm" onClick={() => void setMission(m.id, 'completed')}>
                    Terminer / compte rendu
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type MissionTab = 'propositions' | 'en-cours' | 'historique'

function PartnerMissionsInner() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: MissionTab =
    raw === 'en-cours' || raw === 'historique' ? raw : 'propositions'

  const setTab = (next: MissionTab) => {
    const p = new URLSearchParams(params)
    p.set('tab', next)
    setParams(p, { replace: true })
  }

  return (
    <DashboardLayout variant="partner" title="Mes missions">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'propositions', label: 'Propositions' },
              { id: 'en-cours', label: 'En cours' },
              { id: 'historique', label: 'Historique' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'px-3 py-1.5 rounded-full text-sm font-semibold border',
                tab === t.id
                  ? 'bg-teal-800 text-white border-teal-800'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'propositions' && (
          <p className="text-sm text-slate-600">
            Une proposition n’est pas une commande : vous confirmez d’abord votre disponibilité, puis les
            conditions avec le donneur d’ordre habilité.
          </p>
        )}
        <MissionsList
          filter={tab === 'propositions' ? 'proposals' : tab === 'historique' ? 'history' : 'active'}
        />
      </div>
    </DashboardLayout>
  )
}

export function PartnerProposalsPage() {
  return <Navigate to="/partenaire/missions?tab=propositions" replace />
}

export function PartnerActiveMissionsPage() {
  return (
    <PartnerGate title="Mes missions">
      <PartnerMissionsInner />
    </PartnerGate>
  )
}

export function PartnerHistoryPage() {
  return <Navigate to="/partenaire/missions?tab=historique" replace />
}

function PartnerAvailabilityInner() {
  const { partner, save } = useAnimalPartner()
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  if (!partner) return null

  return (
    <DashboardLayout variant="partner" title="Mes disponibilités">
      <div className="space-y-4 max-w-2xl">
        <Flash msg={msg} err={err} />
        <Card padding="lg" className="space-y-3">
          <div>
            <h3 className="font-semibold text-slate-900">Indiquez vos disponibilités pour recevoir des missions</h3>
            <p className="text-sm text-slate-500">
              Disponible · À confirmer · Indisponible — les créneaux horaires se règlent en sélectionnant un jour.
            </p>
          </div>
          <PartnerAvailabilityCalendar
            value={partner.availabilityCalendar}
            disabled={Boolean(partner.suspendedAt)}
            onChange={(availabilityCalendar) => {
              void save({ availabilityCalendar }).then((error) => {
                if (error) setErr(error)
                else setMsg('Calendrier enregistré.')
              })
            }}
          />
        </Card>
      </div>
    </DashboardLayout>
  )
}

export function PartnerAvailabilityPage() {
  return (
    <PartnerGate title="Disponibilités">
      <PartnerAvailabilityInner />
    </PartnerGate>
  )
}

function PartnerZonesInner() {
  const { partner, save } = useAnimalPartner()
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  if (!partner) return null

  const onSaved = (error: string | null, okMsg: string) => {
    if (error) setErr(error)
    else {
      setErr('')
      setMsg(okMsg)
    }
  }

  return (
    <DashboardLayout variant="partner" title="Mes zones d’intervention">
      <div className="space-y-4 max-w-xl">
        <Flash msg={msg} err={err} />
        <Card padding="lg" className="space-y-5">
          <CommunePicker
            label="Commune de départ"
            single
            value={partner.homeCommune ? [partner.homeCommune] : []}
            onChange={(list) => {
              void save({
                homeCommune: list[0] ?? null,
                city: list[0]?.label || partner.city,
              }).then((e) => onSaved(e, 'Commune de départ enregistrée.'))
            }}
          />
          <CommunePicker
            label="Communes d’intervention"
            value={partner.interventionCommunes}
            onChange={(interventionCommunes) => {
              void save({ interventionCommunes }).then((e) =>
                onSaved(e, 'Communes d’intervention enregistrées.'),
              )
            }}
          />
          <div>
            <p className="text-sm font-medium text-slate-700 mb-2">Rayon facultatif</p>
            <div className="flex flex-wrap gap-2">
              {RADIUS_OPTIONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() =>
                    void save({ radiusKm: Number(r.value) }).then((e) =>
                      onSaved(e, 'Rayon enregistré.'),
                    )
                  }
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-semibold border',
                    partner.radiusKm === Number(r.value)
                      ? 'bg-emerald-900 text-white border-emerald-900'
                      : 'bg-white border-slate-200 text-slate-700',
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  )
}

export function PartnerZonesPage() {
  return (
    <PartnerGate title="Zones">
      <PartnerZonesInner />
    </PartnerGate>
  )
}

const RATE_UNITS = [
  { id: 'visite', label: '€ / visite' },
  { id: 'jour', label: '€ / jour' },
  { id: 'nuit', label: '€ / nuit' },
  { id: 'trajet', label: '€ / trajet' },
  { id: 'heure', label: '€ / heure' },
  { id: 'forfait', label: '€ forfait' },
] as const

function parseRate(raw: string | undefined): { amount: string; unit: string } {
  if (!raw?.trim()) return { amount: '', unit: 'visite' }
  const m = raw.trim().match(/^(\d+(?:[.,]\d+)?)\s*€?\s*(?:\/\s*)?(.*)$/i)
  if (!m) return { amount: raw.trim(), unit: 'visite' }
  const amount = (m[1] || '').replace(',', '.')
  const rest = (m[2] || '').toLowerCase()
  const unit =
    RATE_UNITS.find(u => rest.includes(u.id) || rest.includes(u.label.replace('€ / ', '').replace('€ ', '')))?.id
    || (rest.includes('forfait') ? 'forfait' : 'visite')
  return { amount, unit }
}

function formatRate(amount: string, unit: string): string {
  const n = amount.trim().replace(',', '.')
  if (!n) return ''
  const u = RATE_UNITS.find(x => x.id === unit)?.label || '€'
  return `${n} ${u}`
}

function PartnerServicesInner() {
  const { partner, save } = useAnimalPartner()
  const [tariff, setTariff] = useState<PartnerTariffSchedule | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [ratesDraft, setRatesDraft] = useState<Record<string, { amount: string; unit: string }>>({})
  const [savingRates, setSavingRates] = useState(false)

  useEffect(() => {
    void fetchActivePartnerTariff().then((r) => setTariff(r.tariff))
  }, [])

  useEffect(() => {
    if (!partner) return
    const next: Record<string, { amount: string; unit: string }> = {}
    for (const o of PARTNER_SERVICE_OPTIONS) {
      next[o.id] = parseRate(partner.serviceRates?.[o.id])
    }
    setRatesDraft(next)
  }, [partner?.id, partner?.serviceRates])

  if (!partner) return null

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id]

  const persistRates = async () => {
    setSavingRates(true)
    setErr('')
    setMsg('')
    const serviceRates: Record<string, string> = { ...(partner.serviceRates || {}) }
    for (const o of PARTNER_SERVICE_OPTIONS) {
      if (!partner.services.includes(o.id)) {
        delete serviceRates[o.id]
        continue
      }
      const draft = ratesDraft[o.id] || { amount: '', unit: 'visite' }
      const formatted = formatRate(draft.amount, draft.unit)
      if (formatted) serviceRates[o.id] = formatted
      else delete serviceRates[o.id]
    }
    const error = await save({ serviceRates })
    setSavingRates(false)
    if (error) setErr(error)
    else setMsg('Tarifs enregistrés.')
  }

  return (
    <DashboardLayout variant="partner" title="Mes prestations et tarifs">
      <div className="space-y-4 max-w-2xl">
        <Flash msg={msg} err={err} />
        <Card padding="lg" className="space-y-4">
          <h3 className="font-semibold text-slate-900">Animaux acceptés</h3>
          <div className="flex flex-wrap gap-2">
            {PARTNER_SPECIES_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={Boolean(partner.suspendedAt)}
                onClick={() =>
                  void save({ speciesHandled: toggle(partner.speciesHandled, o.id) }).then((e) => {
                    if (e) setErr(e)
                    else setMsg('Animaux mis à jour.')
                  })
                }
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-semibold border',
                  partner.speciesHandled.includes(o.id)
                    ? 'bg-teal-800 text-white border-teal-800'
                    : 'bg-white border-slate-200',
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
          <Input
            label="Nombre max. d’animaux accueillis"
            type="number"
            min={1}
            disabled={Boolean(partner.suspendedAt)}
            value={partner.maxAnimals ?? ''}
            onChange={(e) =>
              void save({
                maxAnimals: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        </Card>

        <Card padding="lg" className="space-y-4">
          <TransportQuestionnaireFields
            value={partner.transportQuestionnaire ?? EMPTY_TRANSPORT_QUESTIONNAIRE}
            offersTransportService={partner.services.includes('transport')}
            onChange={(next: TransportQuestionnaire) => void save({ transportQuestionnaire: next })}
          />
        </Card>

        <Card padding="lg" className="space-y-4">
          <div>
            <h3 className="font-semibold text-slate-900">Prestations proposées</h3>
            <p className="text-sm text-slate-500">
              Activez vos prestations puis indiquez votre tarif pour chacune.
            </p>
          </div>
          <div className="space-y-3">
            {PARTNER_SERVICE_OPTIONS.map((o) => {
              const active = partner.services.includes(o.id)
              const draft = ratesDraft[o.id] || { amount: '', unit: 'visite' }
              return (
                <div
                  key={o.id}
                  className={cn(
                    'rounded-2xl border p-3 space-y-3',
                    active ? 'border-teal-200 bg-teal-50/40' : 'border-slate-200 bg-white',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={Boolean(partner.suspendedAt)}
                      onClick={() =>
                        void save({ services: toggle(partner.services, o.id) }).then((e) => {
                          if (e) setErr(e)
                          else setMsg(active ? 'Prestation désactivée.' : 'Prestation activée.')
                        })
                      }
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-sm font-semibold border',
                        active
                          ? 'bg-teal-800 text-white border-teal-800'
                          : 'bg-white border-slate-200 text-slate-700',
                      )}
                    >
                      {active ? '✓ ' : ''}{o.label}
                    </button>
                    <span className="text-xs font-medium text-slate-500">
                      {active ? 'Activée' : 'Désactivée'}
                    </span>
                  </div>
                  {active && (
                    <div className="grid sm:grid-cols-[1fr_1fr] gap-2">
                      <Input
                        label="Tarif (€)"
                        inputMode="decimal"
                        placeholder="Ex. 35"
                        disabled={Boolean(partner.suspendedAt)}
                        value={draft.amount}
                        onChange={(e) =>
                          setRatesDraft(prev => ({
                            ...prev,
                            [o.id]: { ...draft, amount: e.target.value.replace(/[^\d.,]/g, '') },
                          }))
                        }
                      />
                      <label className="block space-y-1.5">
                        <span className="text-sm font-medium text-slate-700">Unité</span>
                        <select
                          disabled={Boolean(partner.suspendedAt)}
                          value={draft.unit}
                          onChange={(e) =>
                            setRatesDraft(prev => ({
                              ...prev,
                              [o.id]: { ...draft, unit: e.target.value },
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                        >
                          {RATE_UNITS.map(u => (
                            <option key={u.id} value={u.id}>{u.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <Button
            type="button"
            disabled={savingRates || Boolean(partner.suspendedAt)}
            loading={savingRates}
            onClick={() => void persistRates()}
          >
            Enregistrer mes tarifs
          </Button>
          <p className="text-xs text-slate-500">
            Ces tarifs sont indicatifs. La facturation se fait directement avec le payeur identifié par le
            propriétaire — SécurPats n’encaisse pas.
          </p>
        </Card>

        {tariff && (
          <Card padding="lg" className="space-y-3">
            <h3 className="font-semibold text-slate-900">Grille de référence SécurPats</h3>
            <p className="text-sm text-slate-600">
              {tariff.title} — indicative, distincte de vos tarifs personnels.
            </p>
            <p className="text-sm text-slate-600">{tariff.bodyMd}</p>
            <ul className="text-sm space-y-1">
              {tariff.items.map((item) => (
                <li key={item.code} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
                  <span>{item.label}</span>
                  <span className="tabular-nums font-medium">
                    {item.from_euros ?? '—'} – {item.to_euros ?? '—'} €
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}

export function PartnerServicesPage() {
  return (
    <PartnerGate title="Prestations">
      <PartnerServicesInner />
    </PartnerGate>
  )
}

function PartnerDocumentsInner() {
  const { partner, save, currentUser } = useAnimalPartner()
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (!partner || !currentUser) return null

  const upload = async (kind: 'insurance' | 'acaced', file: File | null) => {
    if (!file) return
    setBusy(true)
    setErr('')
    setMsg('')
    const up = await uploadPartnerDocFile(currentUser.id, kind, file)
    if (up.error || !up.path) {
      setBusy(false)
      setErr(up.error || 'Échec upload')
      return
    }
    const error = await save(
      kind === 'insurance' ? { insuranceDocPath: up.path } : { acacedDocPath: up.path },
    )
    setBusy(false)
    if (error) setErr(error)
    else setMsg('Document enregistré.')
  }

  return (
    <DashboardLayout variant="partner" title="Mes documents professionnels">
      <div className="space-y-4 max-w-xl">
        <Flash msg={msg} err={err} />
        <Card padding="lg" className="space-y-4">
          <p className="text-sm text-slate-600 rounded-xl bg-teal-50 border border-teal-100 px-3 py-2">
            Déposez SIRET, assurance RC professionnelle et ACACED. L’équipe SécurPats vérifie ces
            justificatifs avant validation du compte partenaire.
          </p>
          <Input
            label="SIRET"
            value={partner.siret}
            onChange={(e) => void save({ siret: e.target.value })}
            placeholder="14 chiffres"
          />
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Assurance RC professionnelle</p>
            <p className="text-xs text-slate-500">
              {partner.insuranceDocPath ? 'Document déposé' : 'Aucun fichier'}
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-brand-200 px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              <Upload className="w-4 h-4" />
              {busy ? 'Envoi…' : 'Déposer RC pro'}
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                disabled={busy}
                onChange={(e) => void upload('insurance', e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">ACACED / justificatif si requis</p>
            <p className="text-xs text-slate-500">
              {partner.acacedDocPath ? 'Document déposé' : 'Aucun fichier'}
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-brand-200 px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              <FileText className="w-4 h-4" />
              {busy ? 'Envoi…' : 'Déposer ACACED'}
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                disabled={busy}
                onChange={(e) => void upload('acaced', e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          {partner.services.includes('transport') || partner.transportQuestionnaire?.offersTransport === 'yes' || partner.transportQuestionnaire?.offersTransport === 'pending' ? (
            <TransportQuestionnaireFields
              value={partner.transportQuestionnaire ?? EMPTY_TRANSPORT_QUESTIONNAIRE}
              offersTransportService
              onChange={(next) => void save({ transportQuestionnaire: next })}
              uploading={busy ? 'doc' : null}
              onUpload={(key: TransportDocKey, file: File) => {
                void (async () => {
                  setBusy(true)
                  setErr('')
                  const up = await uploadPartnerDocFile(currentUser.id, key, file)
                  if (up.error || !up.path) {
                    setBusy(false)
                    setErr(up.error || 'Échec upload')
                    return
                  }
                  const next = {
                    ...(partner.transportQuestionnaire ?? EMPTY_TRANSPORT_QUESTIONNAIRE),
                    docs: { ...(partner.transportQuestionnaire?.docs ?? {}), [key]: up.path },
                  }
                  const error = await save({ transportQuestionnaire: next })
                  setBusy(false)
                  if (error) setErr(error)
                  else setMsg('Justificatif de transport enregistré.')
                })()
              }}
            />
          ) : null}
        </Card>
      </div>
    </DashboardLayout>
  )
}

export function PartnerDocumentsPage() {
  return (
    <PartnerGate title="Documents">
      <PartnerDocumentsInner />
    </PartnerGate>
  )
}

function PartnerProfileInner() {
  const { partner, save } = useAnimalPartner()
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  if (!partner) return null

  return (
    <DashboardLayout variant="partner" title="Mon profil">
      <div className="space-y-4 max-w-xl">
        <Flash msg={msg} err={err} />
        <Card padding="lg" className="space-y-4">
          <Input
            label="Raison sociale"
            value={partner.companyName}
            onChange={(e) => void save({ companyName: e.target.value })}
          />
          <Input
            label="Email pro"
            value={partner.contactEmail}
            onChange={(e) => void save({ contactEmail: e.target.value })}
          />
          <Input
            label="Téléphone"
            value={partner.contactPhone}
            onChange={(e) => void save({ contactPhone: e.target.value })}
          />
          <Button
            icon={CheckCircle2}
            onClick={() => {
              setMsg('Profil enregistré.')
              setErr('')
            }}
          >
            Confirmer
          </Button>
        </Card>
        <PartnerPasswordCard />
        <Card padding="lg" className="space-y-2 text-sm text-slate-600">
          <p className="font-semibold text-slate-900">Cadre SécurPats</p>
          <p>
            SécurPats facilite la mise en relation. La contractualisation et le paiement sont directs
            entre le professionnel et le donneur d’ordre habilité.
          </p>
          <Link to="/partenaire/parametres" className="text-emerald-800 font-medium underline">
            Paramètres, notifications et mot de passe
          </Link>
        </Card>
      </div>
    </DashboardLayout>
  )
}

export function PartnerProfilePage() {
  return (
    <PartnerGate title="Profil">
      <PartnerProfileInner />
    </PartnerGate>
  )
}

function PartnerPasswordCard() {
  const { clearMustChangePassword } = useApp()
  const [pwd, setPwd] = useState('')
  const [confirm, setConfirm] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setErr('')
    setMsg('')
    if (pwd.length < 8) {
      setErr('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }
    if (pwd !== confirm) {
      setErr('Les mots de passe ne correspondent pas.')
      return
    }
    setBusy(true)
    const error = await changeOwnPassword(pwd)
    setBusy(false)
    if (error) {
      setErr(error)
      return
    }
    clearMustChangePassword()
    setPwd('')
    setConfirm('')
    setMsg('Mot de passe modifié. Le mot de passe actuel n’est jamais affiché.')
  }

  return (
    <Card padding="lg" className="space-y-4 max-w-xl">
      <h3 className="font-semibold text-slate-900">Mot de passe</h3>
      <p className="text-sm text-slate-600">
        Le mot de passe actuel ne peut pas être consulté. Vous pouvez en définir un nouveau.
      </p>
      <Input label="Nouveau mot de passe" type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} autoComplete="new-password" />
      <Input label="Confirmer le mot de passe" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
      {err && <p className="text-sm text-red-600">{err}</p>}
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      <Button loading={busy} onClick={() => void submit()}>Modifier le mot de passe</Button>
    </Card>
  )
}

function PartnerSettingsInner() {
  const { partner, save } = useAnimalPartner()
  if (!partner) return null
  return (
    <DashboardLayout variant="partner" title="Paramètres et notifications">
      <Card padding="lg" className="space-y-4 max-w-xl">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={partner.acceptUrgent}
            onChange={(e) => void save({ acceptUrgent: e.target.checked })}
          />
          Notifications de missions urgentes
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={partner.acceptNight}
            onChange={(e) => void save({ acceptNight: e.target.checked })}
          />
          Accepter les interventions de nuit
        </label>
        <p className="text-xs text-slate-500 flex items-start gap-2">
          <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          Messagerie sécurisée et sync Google Agenda : prévus à terme (CDC).
        </p>
      </Card>
      <PartnerPasswordCard />
    </DashboardLayout>
  )
}

export function PartnerSettingsPage() {
  return (
    <PartnerGate title="Paramètres">
      <PartnerSettingsInner />
    </PartnerGate>
  )
}
