import { getSupabase } from '@/lib/supabase/client'
import {
  defaultBrandForMark,
  normalizeBrandMark,
  type ProOrgBrand,
} from '@/lib/pro/branding'

export type ProOrg = {
  id: string
  name: string
  kind: string
  city: string | null
  contactEmail: string | null
  notes: string | null
  validatedAt: string | null
  createdAt: string
  logoUrl?: string | null
  logoMark?: string | null
  brandPrimary?: string | null
  brandSecondary?: string | null
  logoAuthorized?: boolean
  logoAuthorizationRef?: string | null
  legalDisplayName?: string | null
  /** Active « Proposer une mission animalière » pour cette org. */
  canProposeAnimalMission?: boolean
}

export type ProProfile = {
  userId: string
  orgId: string | null
  jobTitle: string | null
  permissionLevel: 'read' | 'alert' | 'org_admin'
  validatedAt: string | null
  mfaRequired: boolean
}

export type ProAdvanceDirectives = {
  priority_name: string
  priority_phone: string
  priority_relation: string
  backup_name: string
  backup_phone: string
  backup_relation: string
  tertiary_name: string
  tertiary_phone: string
  tertiary_relation: string
  allow_partner_shelter: boolean
  allow_foster_family: boolean
  people_to_notify: string
  special_instructions: string
  medication: string
  feeding_habits: string
  daily_habits: string
  veterinarian_info: string
  signed_full_name: string
  signed_at: string | null
  consent_accepted: boolean
}

export type ProPetRescue = {
  pet: {
    id: string
    name: string
    species: string
    breed: string
    sex: string
    birth_date: string
    weight: number
    photo: string | null
    allergies: string
    treatments: string
    special_instructions: string
    diet: string
    vet_name: string
    vet_phone: string
    vet_address: string
    identification_number: string
    qr_token: string
  }
  owner: { first_name: string; last_name: string; phone: string } | null
  referents: Array<{
    priority: number
    first_name: string
    last_name: string
    phone: string
    email: string
  }>
  advance_directives?: ProAdvanceDirectives | null
  can_trigger_alert: boolean
}

function mapOrg(row: Record<string, unknown>): ProOrg {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    kind: String(row.kind ?? 'partenaire'),
    city: (row.city as string | null) ?? null,
    contactEmail: (row.contact_email as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    validatedAt: (row.validated_at as string | null) ?? null,
    createdAt: String(row.created_at ?? ''),
    logoUrl: (row.logo_url as string | null) ?? null,
    logoMark: (row.logo_mark as string | null) ?? null,
    brandPrimary: (row.brand_primary as string | null) ?? null,
    brandSecondary: (row.brand_secondary as string | null) ?? null,
    logoAuthorized: Boolean(row.logo_authorized),
    logoAuthorizationRef: (row.logo_authorization_ref as string | null) ?? null,
    legalDisplayName: (row.legal_display_name as string | null) ?? null,
    canProposeAnimalMission: Boolean(row.can_propose_animal_mission),
  }
}

function mapOrgBrand(row: Record<string, unknown>): ProOrgBrand {
  const kind = String(row.kind ?? 'autre')
  const mark = normalizeBrandMark(
    (row.logo_mark as string | null) ?? null,
    kind,
  )
  const defaults = defaultBrandForMark(mark)
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    kind,
    legalDisplayName: String(row.legal_display_name || defaults.legalDisplayName),
    logoUrl: (row.logo_url as string | null) ?? null,
    logoMark: mark,
    brandPrimary: String(row.brand_primary || defaults.brandPrimary),
    brandSecondary: String(row.brand_secondary || defaults.brandSecondary),
    logoAuthorized: Boolean(row.logo_authorized),
    logoAuthorizationRef: (row.logo_authorization_ref as string | null) ?? null,
  }
}

/** Organisation + branding pour l’app SécurPats Secours. */
export async function fetchMyProOrgBrand(): Promise<{
  brand: ProOrgBrand | null
  error: string | null
}> {
  const userId = (await getSupabase().auth.getUser()).data.user?.id
  if (!userId) return { brand: null, error: null }

  const { data: pro, error: proErr } = await getSupabase()
    .from('pro_profiles')
    .select('org_id')
    .eq('user_id', userId)
    .maybeSingle()
  if (proErr) return { brand: null, error: proErr.message }
  if (!pro?.org_id) {
    return { brand: { id: '', name: 'SécurPats Secours', kind: 'autre', ...defaultBrandForMark('generic') }, error: null }
  }

  const { data, error } = await getSupabase()
    .from('pro_organizations')
    .select(
      'id, name, kind, logo_url, logo_mark, brand_primary, brand_secondary, logo_authorized, logo_authorization_ref, legal_display_name',
    )
    .eq('id', pro.org_id)
    .maybeSingle()

  if (error) {
    // Colonnes branding absentes tant que 046 n’est pas appliquée
    if (/column|does not exist/i.test(error.message)) {
      const { data: basic } = await getSupabase()
        .from('pro_organizations')
        .select('id, name, kind')
        .eq('id', pro.org_id)
        .maybeSingle()
      if (!basic) return { brand: null, error: null }
      const mark = normalizeBrandMark(null, basic.kind)
      return {
        brand: {
          id: basic.id,
          name: basic.name,
          kind: basic.kind,
          ...defaultBrandForMark(mark),
        },
        error: null,
      }
    }
    return { brand: null, error: error.message }
  }
  if (!data) return { brand: null, error: null }
  return { brand: mapOrgBrand(data as Record<string, unknown>), error: null }
}

export async function fetchMyProProfile() {
  const { data, error } = await getSupabase()
    .from('pro_profiles')
    .select('user_id, org_id, job_title, permission_level, validated_at, mfa_required')
    .eq('user_id', (await getSupabase().auth.getUser()).data.user?.id ?? '')
    .maybeSingle()
  if (error) return { profile: null as ProProfile | null, error: error.message }
  if (!data) return { profile: null, error: null }
  return {
    profile: {
      userId: data.user_id,
      orgId: data.org_id,
      jobTitle: data.job_title,
      permissionLevel: data.permission_level as ProProfile['permissionLevel'],
      validatedAt: data.validated_at,
      mfaRequired: data.mfa_required,
    } satisfies ProProfile,
    error: null,
  }
}

async function fetchProRescueViaApi(tokenType: 'pet' | 'owner', token: string) {
  const { apiUrl } = await import('@/lib/platform')
  const session = await getSupabase().auth.getSession()
  const accessToken = session.data.session?.access_token
  if (!accessToken) return { data: null, error: 'Session expirée. Reconnectez-vous.' }

  const res = await fetch(apiUrl('/api/emergency/alert'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      action: 'pro-rescue-fiche',
      tokenType,
      qrToken: token,
    }),
  })
  const payload = (await res.json().catch(() => ({}))) as {
    error?: string
    data?: unknown
  }
  if (!res.ok) return { data: null, error: payload.error || 'Fiche inaccessible' }
  return { data: payload.data ?? null, error: null }
}

export async function fetchProPetRescue(token: string) {
  try {
    const api = await fetchProRescueViaApi('pet', token)
    if (api.data) return { data: api.data as ProPetRescue, error: null }
    if (api.error && !/introuvable|404/i.test(api.error)) {
      return { data: null as ProPetRescue | null, error: api.error }
    }
  } catch {
    // fallback RPC
  }

  const { data, error } = await getSupabase().rpc('get_pro_pet_rescue', { token })
  if (error) return { data: null as ProPetRescue | null, error: error.message }
  return { data: data as unknown as ProPetRescue | null, error: null }
}

export async function fetchProOwnerRescue(token: string) {
  type OwnerRescue = {
    bundle: unknown
    can_trigger_alert: boolean
    advance_directives?: ProAdvanceDirectives | null
  }

  try {
    const api = await fetchProRescueViaApi('owner', token)
    if (api.data) return { data: api.data as OwnerRescue, error: null }
    if (api.error && !/introuvable|404/i.test(api.error)) {
      return { data: null as OwnerRescue | null, error: api.error }
    }
  } catch {
    // fallback RPC
  }

  const { data, error } = await getSupabase().rpc('get_pro_owner_rescue', { token })
  if (error) return { data: null as OwnerRescue | null, error: error.message }
  return { data: data as unknown as OwnerRescue | null, error: null }
}

export async function fetchProOrganizations() {
  const { data, error } = await getSupabase()
    .from('pro_organizations')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) return { orgs: [] as ProOrg[], error: error.message }
  return { orgs: (data ?? []).map(r => mapOrg(r as Record<string, unknown>)), error: null }
}

export async function upsertProOrganization(input: {
  id?: string
  name: string
  kind: string
  city?: string
  contactEmail?: string
  notes?: string
  validated?: boolean
  canProposeAnimalMission?: boolean
}) {
  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    kind: input.kind,
    city: input.city?.trim() || null,
    contact_email: input.contactEmail?.trim() || null,
    notes: input.notes?.trim() || null,
    validated_at: input.validated ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }
  if (input.canProposeAnimalMission !== undefined) {
    payload.can_propose_animal_mission = input.canProposeAnimalMission
  }
  if (input.id) {
    const { data, error } = await getSupabase()
      .from('pro_organizations')
      .update(payload as never)
      .eq('id', input.id)
      .select('*')
      .single()
    if (error) return { org: null as ProOrg | null, error: error.message }
    return { org: mapOrg(data as Record<string, unknown>), error: null }
  }
  const { data, error } = await getSupabase()
    .from('pro_organizations')
    .insert(payload as never)
    .select('*')
    .single()
  if (error) return { org: null as ProOrg | null, error: error.message }
  return { org: mapOrg(data as Record<string, unknown>), error: null }
}

export async function setOrgCanProposeMission(
  orgId: string,
  enabled: boolean,
): Promise<{ error: string | null }> {
  const { error } = await getSupabase()
    .from('pro_organizations')
    .update({
      can_propose_animal_mission: enabled,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', orgId)
  if (error) {
    if (/can_propose_animal_mission/i.test(error.message)) {
      return {
        error: 'Colonne absente : appliquez docs/A_APPLIQUER_SQL_051_emergency_auth_propose_mission.sql',
      }
    }
    return { error: error.message }
  }
  return { error: null }
}

/** Admin = toujours ; pro = selon flag org. */
export async function canCurrentUserProposeAnimalMission(
  isAdmin: boolean,
): Promise<{ allowed: boolean; orgId: string | null; error: string | null }> {
  if (isAdmin) return { allowed: true, orgId: null, error: null }
  const userId = (await getSupabase().auth.getUser()).data.user?.id
  if (!userId) return { allowed: false, orgId: null, error: null }
  const { data: pro, error: proErr } = await getSupabase()
    .from('pro_profiles')
    .select('org_id')
    .eq('user_id', userId)
    .maybeSingle()
  if (proErr) return { allowed: false, orgId: null, error: proErr.message }
  if (!pro?.org_id) return { allowed: false, orgId: null, error: null }
  const { data: org, error } = await getSupabase()
    .from('pro_organizations')
    .select('can_propose_animal_mission')
    .eq('id', pro.org_id)
    .maybeSingle()
  if (error) {
    if (/can_propose_animal_mission/i.test(error.message)) {
      return { allowed: false, orgId: pro.org_id, error: null }
    }
    return { allowed: false, orgId: pro.org_id, error: error.message }
  }
  return {
    allowed: Boolean((org as { can_propose_animal_mission?: boolean } | null)?.can_propose_animal_mission),
    orgId: pro.org_id,
    error: null,
  }
}

export async function fetchProProfilesAdmin() {
  const { data, error } = await getSupabase()
    .from('pro_profiles')
    .select('user_id, org_id, job_title, permission_level, validated_at, mfa_required, created_at')
    .order('created_at', { ascending: false })
  if (error) return { rows: [] as Array<Record<string, unknown>>, error: error.message }

  const rows = [] as Array<Record<string, unknown>>
  for (const row of data ?? []) {
    const { data: profile } = await getSupabase()
      .from('profiles')
      .select('email, first_name, last_name, role')
      .eq('id', row.user_id)
      .maybeSingle()
    rows.push({ ...row, profiles: profile ?? null })
  }
  return { rows, error: null }
}

export async function fetchProAccessLogs(limit = 50) {
  const { data, error } = await getSupabase()
    .from('pro_access_logs')
    .select('id, user_id, action, token_type, qr_token, pet_id, owner_id, meta, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return { logs: [], error: error.message }
  return { logs: data ?? [], error: null }
}

export async function fetchMyProAccessLogs(limit = 20) {
  const userId = (await getSupabase().auth.getUser()).data.user?.id
  if (!userId) return { logs: [], error: 'Non connecté' }
  const { data, error } = await getSupabase()
    .from('pro_access_logs')
    .select('id, action, token_type, qr_token, created_at, meta')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return { logs: [], error: error.message }
  return { logs: data ?? [], error: null }
}

export type PublicSignalementRow = {
  id: string
  created_at: string
  token_type: 'pet' | 'owner'
  qr_token: string
  motif: string
  details: string
  reporter_phone_e164: string
  status: string
  sms_verified_at: string | null
}

export async function fetchSignalementsAVerifier(limit = 30) {
  const { data, error } = await getSupabase()
    .from('public_signalements')
    .select('id, created_at, token_type, qr_token, motif, details, reporter_phone_e164, status, sms_verified_at')
    .eq('status', 'a_verifier')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return { rows: [] as PublicSignalementRow[], error: error.message }
  return { rows: (data ?? []) as PublicSignalementRow[], error: null }
}

export async function updateSignalementStatus(id: string, status: 'handled' | 'rejected') {
  const { error } = await getSupabase()
    .from('public_signalements')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
  return { error: error?.message ?? null }
}

/** Extrait un chemin /secours|/famille + token depuis une URL ou un token brut. */
export function parseProQrInput(raw: string): { kind: 'pet' | 'owner'; token: string } | null {
  const value = raw.trim()
  if (!value) return null

  try {
    const url = new URL(value)
    const parts = url.pathname.split('/').filter(Boolean)
    const i = parts.findIndex(p => p === 'secours' || p === 'famille')
    if (i >= 0 && parts[i + 1]) {
      return {
        kind: parts[i] === 'famille' ? 'owner' : 'pet',
        token: decodeURIComponent(parts[i + 1]!),
      }
    }
  } catch {
    // pas une URL absolue
  }

  const pathMatch = value.match(/\/(secours|famille)\/([^/?#]+)/i)
  if (pathMatch?.[1] && pathMatch[2]) {
    return {
      kind: pathMatch[1].toLowerCase() === 'famille' ? 'owner' : 'pet',
      token: decodeURIComponent(pathMatch[2]),
    }
  }

  // Token brut → animal par défaut (QR collier / sticker)
  if (/^[a-zA-Z0-9._-]{6,120}$/.test(value)) {
    return { kind: 'pet', token: value }
  }

  return null
}
