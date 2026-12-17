export type AdvanceDirectives = {
  id: string
  ownerId: string
  petIds: string[]
  /** Clé d’unicité owner+scope (all | pet:uuid | pets:…) */
  scopeKey?: string
  priorityName: string
  priorityPhone: string
  priorityRelation: string
  backupName: string
  backupPhone: string
  backupRelation: string
  tertiaryName: string
  tertiaryPhone: string
  tertiaryRelation: string
  allowPartnerShelter: boolean
  allowFosterFamily: boolean
  peopleToNotify: string
  specialInstructions: string
  medication: string
  feedingHabits: string
  dailyHabits: string
  veterinarianInfo: string
  situations: string[]
  noReferent: boolean
  isDraft: boolean
  documentVersion: number
  documentNumber: string
  contentHash: string
  signedFullName: string
  signatureData: string
  consentAccepted: boolean
  consentVersion: string
  signedAt: string | null
  createdAt: string
  updatedAt: string
}

export const DIRECTIVE_SITUATION_OPTIONS = [
  { id: 'accident', label: 'Accident ou urgence' },
  { id: 'hospital_short', label: 'Hospitalisation de courte durée' },
  { id: 'hospital_long', label: 'Hospitalisation de longue durée' },
  { id: 'loss_autonomy', label: 'Perte d’autonomie' },
  { id: 'ehpad', label: 'Entrée en EHPAD ou en établissement spécialisé' },
  { id: 'death', label: 'Décès' },
  { id: 'other', label: 'Autre situation' },
] as const

export function scopeKeyFromPetIds(petIds: string[]): string {
  if (!petIds.length) return 'all'
  if (petIds.length === 1) return `pet:${petIds[0]}`
  return `pets:${[...petIds].sort().join(',')}`
}

export function emptyAdvanceDirectives(ownerId = ''): Omit<AdvanceDirectives, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    ownerId,
    petIds: [],
    scopeKey: 'all',
    priorityName: '',
    priorityPhone: '',
    priorityRelation: '',
    backupName: '',
    backupPhone: '',
    backupRelation: '',
    tertiaryName: '',
    tertiaryPhone: '',
    tertiaryRelation: '',
    allowPartnerShelter: false,
    allowFosterFamily: false,
    peopleToNotify: '',
    specialInstructions: '',
    medication: '',
    feedingHabits: '',
    dailyHabits: '',
    veterinarianInfo: '',
    situations: [],
    noReferent: false,
    isDraft: true,
    documentVersion: 1,
    documentNumber: '',
    contentHash: '',
    signedFullName: '',
    signatureData: '',
    consentAccepted: false,
    consentVersion: '',
    signedAt: null,
  }
}

export function scopeLabel(directives: Pick<AdvanceDirectives, 'petIds' | 'scopeKey'>, petNames: Map<string, string>): string {
  const ids = directives.petIds
  if (!ids.length || directives.scopeKey === 'all') return 'Tous les animaux'
  return ids.map((id) => petNames.get(id) || 'Animal').join(', ')
}
