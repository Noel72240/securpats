import { getSupabase } from '@/lib/supabase/client'
import type { PlanStatus } from './types'

export type ProtectionPlanRow = {
  id: string
  owner_id: string
  status: PlanStatus
  situations: string[]
  temporary_solutions: string
  definitive_solutions: string
  securpats_recommendations: string
  oriented_organizations: string
  owner_notes: string
  last_reviewed_at: string | null
  created_at: string
  updated_at: string
}

export type DeathDispositionRow = {
  id: string
  owner_id: string
  pet_id: string
  solutions: string[]
  chosen_name: string
  chosen_contact: string
  care_agreement: 'yes' | 'no' | 'unknown' | 'pending'
  has_testamentary_provisions: boolean
  notary_contact: string
  extra_info: string
  confirmation_doc_path: string | null
  wants_securpats_support: boolean
  created_at: string
  updated_at: string
}

export type SupportRequestRow = {
  id: string
  owner_id: string
  plan_id: string | null
  situations: string[]
  message: string
  status: string
  urgent: boolean
  created_at: string
  updated_at: string
}

export type OrientationRow = {
  id: string
  owner_id: string
  request_id: string | null
  directory_id: string | null
  org_name: string
  solution_summary: string
  contact_info: string
  known_conditions: string
  steps_to_take: string
  admin_comment: string
  status: string
  created_at: string
  updated_at: string
}

export type DirectoryRow = {
  id: string
  name: string
  structure_type: string
  contact_email: string
  contact_phone: string
  website: string
  address: string
  geo_zone: string
  species_accepted: string[]
  care_conditions: string
  financial_conditions: string
  situations_handled: string[]
  extra_info: string
  verified_at: string | null
  status: 'referenced' | 'official_partner'
  active: boolean
  created_at: string
  updated_at: string
}

export async function fetchProtectionPlan(ownerId: string) {
  return getSupabase()
    .from('owner_protection_plans')
    .select('*')
    .eq('owner_id', ownerId)
    .maybeSingle()
}

export async function upsertProtectionPlan(
  ownerId: string,
  patch: Partial<Omit<ProtectionPlanRow, 'id' | 'owner_id' | 'created_at'>>,
) {
  const now = new Date().toISOString()
  const existing = await fetchProtectionPlan(ownerId)
  if (existing.data?.id) {
    return getSupabase()
      .from('owner_protection_plans')
      .update({ ...patch, updated_at: now, last_reviewed_at: now })
      .eq('id', existing.data.id)
      .select('*')
      .single()
  }
  return getSupabase()
    .from('owner_protection_plans')
    .insert({
      owner_id: ownerId,
      status: 'to_complete',
      situations: [],
      temporary_solutions: '',
      definitive_solutions: '',
      securpats_recommendations: '',
      oriented_organizations: '',
      owner_notes: '',
      last_reviewed_at: now,
      updated_at: now,
      ...patch,
    })
    .select('*')
    .single()
}

export async function fetchDeathDispositions(ownerId: string) {
  return getSupabase().from('pet_death_dispositions').select('*').eq('owner_id', ownerId)
}

export async function upsertDeathDisposition(
  ownerId: string,
  petId: string,
  patch: Partial<Omit<DeathDispositionRow, 'id' | 'owner_id' | 'pet_id' | 'created_at'>>,
) {
  const now = new Date().toISOString()
  const { data: existing } = await getSupabase()
    .from('pet_death_dispositions')
    .select('id')
    .eq('pet_id', petId)
    .maybeSingle()
  if (existing?.id) {
    return getSupabase()
      .from('pet_death_dispositions')
      .update({ ...patch, updated_at: now })
      .eq('id', existing.id)
      .select('*')
      .single()
  }
  return getSupabase()
    .from('pet_death_dispositions')
    .insert({
      owner_id: ownerId,
      pet_id: petId,
      solutions: [],
      chosen_name: '',
      chosen_contact: '',
      care_agreement: 'unknown',
      has_testamentary_provisions: false,
      notary_contact: '',
      extra_info: '',
      wants_securpats_support: false,
      updated_at: now,
      ...patch,
    })
    .select('*')
    .single()
}

export async function createSupportRequest(input: {
  ownerId: string
  planId?: string | null
  situations: string[]
  message: string
  urgent?: boolean
}) {
  const now = new Date().toISOString()
  const res = await getSupabase()
    .from('owner_support_requests')
    .insert({
      owner_id: input.ownerId,
      plan_id: input.planId || null,
      situations: input.situations,
      message: input.message,
      status: 'open',
      urgent: Boolean(input.urgent),
      updated_at: now,
    })
    .select('*')
    .single()
  if (!res.error && input.planId) {
    await getSupabase()
      .from('owner_protection_plans')
      .update({ status: 'request_sent', updated_at: now })
      .eq('id', input.planId)
  } else if (!res.error) {
    await upsertProtectionPlan(input.ownerId, {
      status: 'request_sent',
      situations: input.situations,
    })
  }
  return res
}

export async function fetchOwnerOrientations(ownerId: string) {
  return getSupabase()
    .from('owner_orientations')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
}

export async function fetchDirectoryAdmin() {
  return getSupabase()
    .from('orientation_directory')
    .select('*')
    .order('name', { ascending: true })
}

export async function fetchSupportRequestsAdmin() {
  return getSupabase()
    .from('owner_support_requests')
    .select('*')
    .order('created_at', { ascending: false })
}

export async function fetchOrientationsAdmin() {
  return getSupabase()
    .from('owner_orientations')
    .select('*')
    .order('created_at', { ascending: false })
}

export async function fetchAdminCaseNotes(ownerId: string) {
  return getSupabase()
    .from('admin_case_notes')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
}
