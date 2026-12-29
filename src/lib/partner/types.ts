/** Autorisation de recours à un partenaire animalier + plafond + payeur (SQL 047). */
import type { PartnerCommune } from './communes'

export type PartnerAvailability = 'available' | 'unavailable' | 'full'

/** Statut de disponibilité immédiate (CDC 09/12/2026). */
export type PartnerImmediateMode = 'immediate' | 'appointment' | 'unavailable'

export type PartnerDayStatus = 'available' | 'partial' | 'unavailable'

export type PartnerTimeSlot = { start: string; end: string }

export type PartnerCalendarDay = {
  status: PartnerDayStatus
  slots?: PartnerTimeSlot[]
  note?: string
}

export type PartnerAvailabilityCalendar = {
  recurring?: Partial<Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', PartnerCalendarDay>>
  days?: Record<string, PartnerCalendarDay>
}

export type PartnerMissionStatus =
  | 'pending'
  | 'proposed'
  | 'accepted'
  | 'refused'
  | 'in_progress'
  | 'animal_secured'
  | 'completed'
  | 'cancelled'

export type CareMissionUrgency = 'low' | 'normal' | 'high' | 'critical'

export type CareMissionStatusLogEntry = {
  at: string
  from?: string
  to: string
  by: string
}

export const SPENDING_CAP_PRESETS = [50, 100, 200, 350, 500] as const

export type PartnerCareAuthorization = {
  id: string
  ownerId: string
  petId: string | null
  allowPartner: boolean
  /** Autorise SecurPats à rechercher un pro animalier. */
  allowSecurpatsSearch: boolean
  /** Autorise les secours habilités à solliciter un partenaire. */
  allowRescueSolicit: boolean
  /** Autorise les référents mandatés à commander une prestation. */
  allowReferentMandate: boolean
  spendingCapEuros: number | null
  customCapEuros: number | null
  payerName: string
  payerPhone: string
  payerEmail: string
  payerRelation: string
  tariffVersion: string
  tariffAcceptedAt: string | null
  revokedAt: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export type PartnerTariffItem = {
  code: string
  label: string
  from_euros?: number
  to_euros?: number
}

export type PartnerTariffSchedule = {
  id: string
  version: string
  title: string
  bodyMd: string
  items: PartnerTariffItem[]
  active: boolean
  publishedAt: string | null
}

export type AnimalPartner = {
  id: string
  userId: string | null
  companyName: string
  siret: string
  contactEmail: string
  contactPhone: string
  city: string
  radiusKm: number | null
  homeCommune: PartnerCommune | null
  interventionCommunes: PartnerCommune[]
  availabilityCalendar: PartnerAvailabilityCalendar
  immediateMode: PartnerImmediateMode
  immediateExpiresAt: string | null
  acceptUrgent: boolean
  acceptNight: boolean
  maxAnimals: number | null
  insuranceDocPath: string
  acacedDocPath: string
  serviceRates: Record<string, string>
  speciesHandled: string[]
  services: string[]
  availabilityStatus: PartnerAvailability
  validatedAt: string | null
  suspendedAt: string | null
  pilotPartner: boolean
  notes: string
  transportQuestionnaire: import('@/lib/pro/transport-questionnaire').TransportQuestionnaire
}

export const PARTNER_SPECIES_OPTIONS = [
  { id: 'dogs', label: 'Chiens' },
  { id: 'cats', label: 'Chats' },
  { id: 'nac', label: 'NAC' },
  { id: 'equines', label: 'Équidés' },
  { id: 'farm', label: 'Animaux de ferme' },
  { id: 'birds', label: 'Oiseaux' },
] as const

export const PARTNER_SERVICE_OPTIONS = [
  { id: 'home_visit', label: 'Visite à domicile' },
  { id: 'walk', label: 'Promenade' },
  { id: 'owner_home', label: 'Garde au domicile du propriétaire' },
  { id: 'sitter_home', label: 'Garde au domicile du pet-sitter' },
  { id: 'transport', label: 'Transport animal' },
  { id: 'emergency_board', label: 'Garde d’urgence' },
  { id: 'long_term', label: 'Garde de longue durée' },
  { id: 'reactive', label: 'Animal réactif' },
] as const

export const IMMEDIATE_MODE_OPTIONS: { id: PartnerImmediateMode; label: string }[] = [
  { id: 'immediate', label: 'Disponible pour une intervention immédiate' },
  { id: 'appointment', label: 'Disponible sur rendez-vous uniquement' },
  { id: 'unavailable', label: 'Temporairement indisponible' },
]

export type AnimalPartnerMission = {
  id: string
  partnerId: string | null
  ownerId: string | null
  petId: string | null
  authorizationId: string | null
  status: PartnerMissionStatus
  estimatedCostEuros: number | null
  spendingCapEuros: number | null
  locationText: string
  motif: string
  urgency: CareMissionUrgency | string
  professionalType: string
  scheduledAt: string | null
  durationLabel: string
  extraNotes: string
  ownerLabel: string
  animalsLabel: string
  petIds: string[]
  triggeredBy: string | null
  triggeredByLabel: string
  triggeredByRole: string
  statusLog: CareMissionStatusLogEntry[]
  claimedBy: string | null
  createdAt: string
  updatedAt: string
}

export function emptyPartnerCareAuth(ownerId: string, petId: string | null = null): Omit<
  PartnerCareAuthorization,
  'id' | 'createdAt' | 'updatedAt'
> {
  return {
    ownerId,
    petId,
    allowPartner: false,
    allowSecurpatsSearch: false,
    allowRescueSolicit: false,
    allowReferentMandate: false,
    spendingCapEuros: 200,
    customCapEuros: null,
    payerName: '',
    payerPhone: '',
    payerEmail: '',
    payerRelation: '',
    tariffVersion: '',
    tariffAcceptedAt: null,
    revokedAt: null,
    notes: '',
  }
}

export function effectiveCapEuros(auth: Pick<PartnerCareAuthorization, 'spendingCapEuros' | 'customCapEuros'>): number | null {
  if (auth.customCapEuros != null && auth.customCapEuros > 0) return auth.customCapEuros
  return auth.spendingCapEuros
}
