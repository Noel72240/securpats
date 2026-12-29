export type TransportAnswer = 'yes' | 'no' | 'pending' | 'na'

export type TransportDocKey = 'tav' | 'lightGoods' | 'dreal' | 'ddpp' | 'insuranceTransport'

export type TransportQuestionnaire = {
  offersTransport: TransportAnswer | ''
  hasTav: TransportAnswer | ''
  hasLightGoodsCapacity: TransportAnswer | ''
  hasDrealLicense: TransportAnswer | ''
  hasDdppAuth: TransportAnswer | ''
  insuranceCoversTransport: TransportAnswer | ''
  transportMode: 'solo' | 'with_care' | ''
  docs: Partial<Record<TransportDocKey, string>>
}

export const TRANSPORT_ANSWERS: { id: TransportAnswer; label: string }[] = [
  { id: 'yes', label: 'Oui' },
  { id: 'no', label: 'Non' },
  { id: 'pending', label: 'En cours d’obtention' },
  { id: 'na', label: 'Non concerné' },
]

export const EMPTY_TRANSPORT_QUESTIONNAIRE: TransportQuestionnaire = {
  offersTransport: '',
  hasTav: '',
  hasLightGoodsCapacity: '',
  hasDrealLicense: '',
  hasDdppAuth: '',
  insuranceCoversTransport: '',
  transportMode: '',
  docs: {},
}

export function parseTransportQuestionnaire(raw: unknown): TransportQuestionnaire {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const answer = (value: unknown): TransportAnswer | '' =>
    value === 'yes' || value === 'no' || value === 'pending' || value === 'na' ? value : ''
  const docsRaw = src.docs && typeof src.docs === 'object' ? (src.docs as Record<string, unknown>) : {}
  const docs: TransportQuestionnaire['docs'] = {}
  for (const key of ['tav', 'lightGoods', 'dreal', 'ddpp', 'insuranceTransport'] as TransportDocKey[]) {
    if (typeof docsRaw[key] === 'string' && docsRaw[key]) docs[key] = docsRaw[key] as string
  }
  return {
    offersTransport: answer(src.offersTransport),
    hasTav: answer(src.hasTav),
    hasLightGoodsCapacity: answer(src.hasLightGoodsCapacity),
    hasDrealLicense: answer(src.hasDrealLicense),
    hasDdppAuth: answer(src.hasDdppAuth),
    insuranceCoversTransport: answer(src.insuranceCoversTransport),
    transportMode: src.transportMode === 'solo' || src.transportMode === 'with_care' ? src.transportMode : '',
    docs,
  }
}

export function transportDetailsRequired(q: TransportQuestionnaire, offersTransportService = false): boolean {
  return offersTransportService || q.offersTransport === 'yes' || q.offersTransport === 'pending'
}

export function transportAnswerLabel(value: string): string {
  return TRANSPORT_ANSWERS.find((item) => item.id === value)?.label || 'Non renseigné'
}
