import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import type { PartnerCommune } from './communes'
import type {
  AnimalPartner,
  AnimalPartnerMission,
  PartnerAvailability,
  PartnerAvailabilityCalendar,
  PartnerCareAuthorization,
  PartnerImmediateMode,
  PartnerMissionStatus,
  PartnerTariffItem,
  PartnerTariffSchedule,
} from './types'
import { parseTransportQuestionnaire } from '@/lib/pro/transport-questionnaire'

type AuthRow = {
  id: string
  owner_id: string
  pet_id: string | null
  allow_partner: boolean
  allow_securpats_search?: boolean | null
  allow_rescue_solicit?: boolean | null
  allow_referent_mandate?: boolean | null
  spending_cap_euros: number | null
  custom_cap_euros: number | null
  payer_name: string
  payer_phone: string
  payer_email: string
  payer_relation: string
  tariff_version: string
  tariff_accepted_at: string | null
  revoked_at: string | null
  notes: string
  created_at: string
  updated_at: string
}

type TariffRow = {
  id: string
  version: string
  title: string
  body_md: string
  items: PartnerTariffItem[] | null
  active: boolean
  published_at: string | null
}

type PartnerRow = {
  id: string
  user_id: string | null
  company_name: string
  siret: string | null
  contact_email: string | null
  contact_phone: string | null
  city: string | null
  radius_km: number | null
  home_commune?: PartnerCommune | null
  intervention_communes?: PartnerCommune[] | null
  availability_calendar?: PartnerAvailabilityCalendar | null
  immediate_mode?: PartnerImmediateMode | null
  immediate_expires_at?: string | null
  accept_urgent?: boolean | null
  accept_night?: boolean | null
  max_animals?: number | null
  insurance_doc_path?: string | null
  acaced_doc_path?: string | null
  service_rates?: Record<string, string> | null
  species_handled: string[] | null
  services: string[] | null
  availability_status: PartnerAvailability
  validated_at: string | null
  suspended_at: string | null
  pilot_partner: boolean
  notes: string
  transport_questionnaire?: unknown
}

type MissionRow = {
  id: string
  partner_id: string | null
  owner_id: string | null
  pet_id: string | null
  authorization_id: string | null
  status: PartnerMissionStatus
  estimated_cost_euros: number | null
  spending_cap_euros: number | null
  location_text: string | null
  motif?: string | null
  urgency?: string | null
  professional_type?: string | null
  scheduled_at?: string | null
  duration_label?: string | null
  extra_notes?: string | null
  owner_label?: string | null
  animals_label?: string | null
  pet_ids?: string[] | null
  triggered_by?: string | null
  triggered_by_label?: string | null
  triggered_by_role?: string | null
  status_log?: unknown
  claimed_by?: string | null
  created_at: string
  updated_at: string
}

function fromAuthRow(row: AuthRow): PartnerCareAuthorization {
  const allowPartner = row.allow_partner
  return {
    id: row.id,
    ownerId: row.owner_id,
    petId: row.pet_id,
    allowPartner,
    allowSecurpatsSearch: row.allow_securpats_search ?? allowPartner,
    allowRescueSolicit: row.allow_rescue_solicit ?? allowPartner,
    allowReferentMandate: row.allow_referent_mandate ?? false,
    spendingCapEuros: row.spending_cap_euros,
    customCapEuros: row.custom_cap_euros,
    payerName: row.payer_name ?? '',
    payerPhone: row.payer_phone ?? '',
    payerEmail: row.payer_email ?? '',
    payerRelation: row.payer_relation ?? '',
    tariffVersion: row.tariff_version ?? '',
    tariffAcceptedAt: row.tariff_accepted_at,
    revokedAt: row.revoked_at,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function fromTariffRow(row: TariffRow): PartnerTariffSchedule {
  return {
    id: row.id,
    version: row.version,
    title: row.title,
    bodyMd: row.body_md ?? '',
    items: Array.isArray(row.items) ? row.items : [],
    active: row.active,
    publishedAt: row.published_at,
  }
}

function fromPartnerRow(row: PartnerRow): AnimalPartner {
  return {
    id: row.id,
    userId: row.user_id,
    companyName: row.company_name,
    siret: row.siret ?? '',
    contactEmail: row.contact_email ?? '',
    contactPhone: row.contact_phone ?? '',
    city: row.city ?? '',
    radiusKm: row.radius_km,
    homeCommune: row.home_commune ?? null,
    interventionCommunes: Array.isArray(row.intervention_communes) ? row.intervention_communes : [],
    availabilityCalendar:
      row.availability_calendar && typeof row.availability_calendar === 'object'
        ? row.availability_calendar
        : {},
    immediateMode: row.immediate_mode ?? 'unavailable',
    immediateExpiresAt: row.immediate_expires_at ?? null,
    acceptUrgent: row.accept_urgent !== false,
    acceptNight: Boolean(row.accept_night),
    maxAnimals: row.max_animals ?? null,
    insuranceDocPath: row.insurance_doc_path ?? '',
    acacedDocPath: row.acaced_doc_path ?? '',
    serviceRates:
      row.service_rates && typeof row.service_rates === 'object' ? row.service_rates : {},
    speciesHandled: row.species_handled ?? [],
    services: row.services ?? [],
    availabilityStatus: row.availability_status,
    validatedAt: row.validated_at,
    suspendedAt: row.suspended_at,
    pilotPartner: Boolean(row.pilot_partner),
    notes: row.notes ?? '',
    transportQuestionnaire: parseTransportQuestionnaire(row.transport_questionnaire),
  }
}

export type PartnerProfilePatch = Partial<{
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
  notes: string
  transportQuestionnaire: import('@/lib/pro/transport-questionnaire').TransportQuestionnaire
}>

function toPartnerPayload(patch: PartnerProfilePatch): Record<string, unknown> {
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (patch.companyName !== undefined) payload.company_name = patch.companyName
  if (patch.siret !== undefined) payload.siret = patch.siret
  if (patch.contactEmail !== undefined) payload.contact_email = patch.contactEmail
  if (patch.contactPhone !== undefined) payload.contact_phone = patch.contactPhone
  if (patch.city !== undefined) payload.city = patch.city
  if (patch.radiusKm !== undefined) payload.radius_km = patch.radiusKm
  if (patch.homeCommune !== undefined) payload.home_commune = patch.homeCommune
  if (patch.interventionCommunes !== undefined) {
    payload.intervention_communes = patch.interventionCommunes
  }
  if (patch.availabilityCalendar !== undefined) {
    payload.availability_calendar = patch.availabilityCalendar
  }
  if (patch.immediateMode !== undefined) {
    payload.immediate_mode = patch.immediateMode
    payload.availability_status =
      patch.immediateMode === 'immediate'
        ? 'available'
        : patch.immediateMode === 'appointment'
          ? 'full'
          : 'unavailable'
  }
  if (patch.immediateExpiresAt !== undefined) {
    payload.immediate_expires_at = patch.immediateExpiresAt
  }
  if (patch.acceptUrgent !== undefined) payload.accept_urgent = patch.acceptUrgent
  if (patch.acceptNight !== undefined) payload.accept_night = patch.acceptNight
  if (patch.maxAnimals !== undefined) payload.max_animals = patch.maxAnimals
  if (patch.insuranceDocPath !== undefined) payload.insurance_doc_path = patch.insuranceDocPath
  if (patch.acacedDocPath !== undefined) payload.acaced_doc_path = patch.acacedDocPath
  if (patch.serviceRates !== undefined) payload.service_rates = patch.serviceRates
  if (patch.speciesHandled !== undefined) payload.species_handled = patch.speciesHandled
  if (patch.services !== undefined) payload.services = patch.services
  if (patch.availabilityStatus !== undefined) payload.availability_status = patch.availabilityStatus
  if (patch.notes !== undefined) payload.notes = patch.notes
  if (patch.transportQuestionnaire !== undefined) payload.transport_questionnaire = patch.transportQuestionnaire
  return payload
}

function parseStatusLog(raw: unknown): AnimalPartnerMission['statusLog'] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const row = entry as Record<string, unknown>
    const to = typeof row.to === 'string' ? row.to : ''
    const at = typeof row.at === 'string' ? row.at : ''
    if (!to || !at) return []
    return [{
      at,
      to,
      from: typeof row.from === 'string' ? row.from : undefined,
      by: typeof row.by === 'string' ? row.by : '',
    }]
  })
}

export function fromMissionRow(row: MissionRow): AnimalPartnerMission {
  return {
    id: row.id,
    partnerId: row.partner_id,
    ownerId: row.owner_id,
    petId: row.pet_id,
    authorizationId: row.authorization_id,
    status: row.status,
    estimatedCostEuros: row.estimated_cost_euros,
    spendingCapEuros: row.spending_cap_euros,
    locationText: row.location_text ?? '',
    motif: row.motif ?? '',
    urgency: row.urgency || 'normal',
    professionalType: row.professional_type ?? '',
    scheduledAt: row.scheduled_at ?? null,
    durationLabel: row.duration_label ?? '',
    extraNotes: row.extra_notes ?? '',
    ownerLabel: row.owner_label ?? '',
    animalsLabel: row.animals_label ?? '',
    petIds: row.pet_ids ?? [],
    triggeredBy: row.triggered_by ?? null,
    triggeredByLabel: row.triggered_by_label ?? '',
    triggeredByRole: row.triggered_by_role ?? '',
    statusLog: parseStatusLog(row.status_log),
    claimedBy: row.claimed_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function missingTable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  const msg = error.message || ''
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    /partner_care_authorizations|animal_partners|partner_tariff|animal_partner_missions/i.test(msg)
  )
}

export async function fetchActivePartnerCareAuths(ownerId: string): Promise<{
  list: PartnerCareAuthorization[]
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { list: [], error: null }
  const { data, error } = await getSupabase()
    .from('partner_care_authorizations')
    .select('*')
    .eq('owner_id', ownerId)
    .is('revoked_at', null)
    .order('updated_at', { ascending: false })
  if (error) {
    if (missingTable(error)) {
      return {
        list: [],
        error: 'Table absente : appliquez supabase/migrations/047_client_feedback_dec2026.sql',
      }
    }
    return { list: [], error: error.message }
  }
  return { list: ((data || []) as AuthRow[]).map(fromAuthRow), error: null }
}

export async function savePartnerCareAuth(
  data: Omit<PartnerCareAuthorization, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<{ auth: PartnerCareAuthorization | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { auth: null, error: 'Supabase non configuré' }

  const anyAuth =
    data.allowPartner ||
    data.allowSecurpatsSearch ||
    data.allowRescueSolicit ||
    data.allowReferentMandate

  const payload = {
    owner_id: data.ownerId,
    pet_id: data.petId,
    allow_partner: anyAuth,
    allow_securpats_search: data.allowSecurpatsSearch,
    allow_rescue_solicit: data.allowRescueSolicit,
    allow_referent_mandate: data.allowReferentMandate,
    spending_cap_euros: data.spendingCapEuros,
    custom_cap_euros: data.customCapEuros,
    payer_name: data.payerName.trim(),
    payer_phone: data.payerPhone.trim(),
    payer_email: data.payerEmail.trim(),
    payer_relation: data.payerRelation.trim(),
    tariff_version: data.tariffVersion,
    tariff_accepted_at: data.tariffAcceptedAt,
    notes: data.notes.trim(),
    updated_at: new Date().toISOString(),
  }

  const sb = getSupabase()

  if (data.id) {
    const { data: saved, error } = await sb
      .from('partner_care_authorizations')
      .update(payload as never)
      .eq('id', data.id)
      .select()
      .single()
    if (error) {
      if (/allow_securpats_search|allow_rescue_solicit|allow_referent_mandate/i.test(error.message)) {
        return {
          auth: null,
          error: 'Colonnes absentes : appliquez docs/A_APPLIQUER_SQL_051_emergency_auth_propose_mission.sql',
        }
      }
      return { auth: null, error: error.message }
    }
    return { auth: fromAuthRow(saved as AuthRow), error: null }
  }

  let revokeQ = sb
    .from('partner_care_authorizations')
    .update({ revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('owner_id', data.ownerId)
    .is('revoked_at', null)
  revokeQ = data.petId == null ? revokeQ.is('pet_id', null) : revokeQ.eq('pet_id', data.petId)
  await revokeQ

  const { data: saved, error } = await sb
    .from('partner_care_authorizations')
    .insert(payload as never)
    .select()
    .single()
  if (error) {
    if (/allow_securpats_search|allow_rescue_solicit|allow_referent_mandate/i.test(error.message)) {
      return {
        auth: null,
        error: 'Colonnes absentes : appliquez docs/A_APPLIQUER_SQL_051_emergency_auth_propose_mission.sql',
      }
    }
    return { auth: null, error: error.message }
  }
  return { auth: fromAuthRow(saved as AuthRow), error: null }
}

export async function fetchAvailableAnimalPartners(): Promise<{
  list: AnimalPartner[]
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { list: [], error: null }
  const { data, error } = await getSupabase()
    .from('animal_partners')
    .select('*')
    .is('suspended_at', null)
    .not('validated_at', 'is', null)
    .order('company_name')
    .limit(100)
  if (error) {
    if (missingTable(error)) return { list: [], error: null }
    return { list: [], error: error.message }
  }
  return { list: ((data || []) as PartnerRow[]).map(fromPartnerRow), error: null }
}

export async function createPartnerMission(input: {
  partnerId: string
  ownerId?: string | null
  petId?: string | null
  authorizationId?: string | null
  locationText: string
  estimatedCostEuros?: number | null
  spendingCapEuros?: number | null
  meta?: Record<string, unknown>
}): Promise<{ mission: AnimalPartnerMission | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { mission: null, error: 'Supabase non configuré' }
  const { data, error } = await getSupabase()
    .from('animal_partner_missions')
    .insert({
      partner_id: input.partnerId,
      owner_id: input.ownerId ?? null,
      pet_id: input.petId ?? null,
      authorization_id: input.authorizationId ?? null,
      status: 'pending',
      location_text: input.locationText.trim(),
      estimated_cost_euros: input.estimatedCostEuros ?? null,
      spending_cap_euros: input.spendingCapEuros ?? null,
      meta: input.meta ?? {},
      updated_at: new Date().toISOString(),
    } as never)
    .select('*')
    .single()
  if (error) return { mission: null, error: error.message }
  return { mission: fromMissionRow(data as MissionRow), error: null }
}

export async function revokePartnerCareAuth(id: string): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured()) return { error: 'Supabase non configuré' }
  const { error } = await getSupabase()
    .from('partner_care_authorizations')
    .update({ revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', id)
  return { error: error?.message ?? null }
}

export async function fetchActivePartnerTariff(): Promise<{
  tariff: PartnerTariffSchedule | null
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { tariff: null, error: null }
  const { data, error } = await getSupabase()
    .from('partner_tariff_schedules')
    .select('*')
    .eq('active', true)
    .order('published_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    if (missingTable(error)) return { tariff: null, error: null }
    return { tariff: null, error: error.message }
  }
  if (!data) return { tariff: null, error: null }
  const row = data as unknown as TariffRow
  return { tariff: fromTariffRow(row), error: null }
}

export async function fetchMyAnimalPartner(userId: string): Promise<{
  partner: AnimalPartner | null
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { partner: null, error: null }
  const { data, error } = await getSupabase()
    .from('animal_partners')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) {
    if (missingTable(error)) return { partner: null, error: null }
    return { partner: null, error: error.message }
  }
  if (!data) return { partner: null, error: null }
  return { partner: fromPartnerRow(data as PartnerRow), error: null }
}

export async function updatePartnerAvailability(
  partnerId: string,
  status: PartnerAvailability,
): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured()) return { error: 'Supabase non configuré' }
  const mode: PartnerImmediateMode =
    status === 'available' ? 'immediate' : status === 'full' ? 'appointment' : 'unavailable'
  const { error } = await getSupabase()
    .from('animal_partners')
    // Colonnes SQL 050 pas encore dans database.types généré
    .update({
      availability_status: status,
      immediate_mode: mode,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', partnerId)
  return { error: error?.message ?? null }
}

export async function updatePartnerProfile(
  partnerId: string,
  patch: PartnerProfilePatch,
): Promise<{ partner: AnimalPartner | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { partner: null, error: 'Supabase non configuré' }
  const { data, error } = await getSupabase()
    .from('animal_partners')
    .update(toPartnerPayload(patch) as never)
    .eq('id', partnerId)
    .select('*')
    .single()
  if (error) {
    if (missingTable(error) || /column|immediate_mode|intervention_communes|home_commune/i.test(error.message)) {
      return {
        partner: null,
        error: 'Colonnes absentes : appliquez docs/A_APPLIQUER_SQL_050_partner_space_cdc.sql',
      }
    }
    return { partner: null, error: error.message }
  }
  return { partner: fromPartnerRow(data as PartnerRow), error: null }
}

export async function fetchPartnerMissions(partnerId: string): Promise<{
  list: AnimalPartnerMission[]
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { list: [], error: null }
  const { data, error } = await getSupabase()
    .from('animal_partner_missions')
    .select('*')
    .or(`partner_id.eq.${partnerId},and(partner_id.is.null,status.eq.pending)`)
    .order('created_at', { ascending: false })
    .limit(80)
  if (error) {
    if (missingTable(error)) return { list: [], error: null }
    if (/claimed_by|schema cache/i.test(error.message)) {
      return {
        list: [],
        error: 'Base pas à jour : appliquez docs/A_APPLIQUER_SQL_061_care_missions_visible_petsitters.sql',
      }
    }
    return { list: [], error: error.message }
  }
  const { filterLocallyHiddenCareMissions } = await import('@/lib/partner/care-mission-claim')
  const list = filterLocallyHiddenCareMissions(
    ((data || []) as MissionRow[])
      .map(fromMissionRow)
      .filter((m) => m.partnerId === partnerId || (!m.partnerId && !m.claimedBy && m.status === 'pending')),
  )
  return { list, error: null }
}

export async function updateMissionStatus(
  missionId: string,
  status: PartnerMissionStatus,
  actor = 'Partenaire',
): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured()) return { error: 'Supabase non configuré' }
  const sb = getSupabase()
  const { data: current, error: readErr } = await sb
    .from('animal_partner_missions')
    .select('status, status_log')
    .eq('id', missionId)
    .maybeSingle()
  if (readErr) return { error: readErr.message }
  const prev = (current as { status?: string; status_log?: unknown } | null)?.status
  const log = parseStatusLog((current as { status_log?: unknown } | null)?.status_log)
  log.push({
    at: new Date().toISOString(),
    from: prev,
    to: status,
    by: actor,
  })
  const { error } = await sb
    .from('animal_partner_missions')
    .update({
      status,
      status_log: log,
      updated_at: new Date().toISOString(),
    })
    .eq('id', missionId)
  if (error) return { error: error.message }
  const { notifyCareMission } = await import('@/lib/partner/care-mission-notify')
  await notifyCareMission(missionId, 'status')
  return { error: null }
}
