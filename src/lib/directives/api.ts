import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import {
  emptyAdvanceDirectives,
  scopeKeyFromPetIds,
  type AdvanceDirectives,
} from './types'

type Row = {
  id: string
  owner_id: string
  pet_ids: string[] | null
  scope_key?: string | null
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
  situations?: string[] | null
  no_referent?: boolean | null
  is_draft?: boolean | null
  document_version?: number | null
  document_number?: string | null
  content_hash?: string | null
  signed_full_name: string
  signature_data: string
  consent_accepted: boolean
  consent_version: string
  signed_at: string | null
  created_at: string
  updated_at: string
}

function fromRow(row: Row): AdvanceDirectives {
  const petIds = row.pet_ids ?? []
  return {
    id: row.id,
    ownerId: row.owner_id,
    petIds,
    scopeKey: row.scope_key || scopeKeyFromPetIds(petIds),
    priorityName: row.priority_name,
    priorityPhone: row.priority_phone,
    priorityRelation: row.priority_relation,
    backupName: row.backup_name,
    backupPhone: row.backup_phone,
    backupRelation: row.backup_relation,
    tertiaryName: row.tertiary_name,
    tertiaryPhone: row.tertiary_phone,
    tertiaryRelation: row.tertiary_relation,
    allowPartnerShelter: row.allow_partner_shelter,
    allowFosterFamily: row.allow_foster_family,
    peopleToNotify: row.people_to_notify,
    specialInstructions: row.special_instructions,
    medication: row.medication,
    feedingHabits: row.feeding_habits,
    dailyHabits: row.daily_habits,
    veterinarianInfo: row.veterinarian_info,
    situations: row.situations ?? [],
    noReferent: Boolean(row.no_referent),
    isDraft: row.is_draft == null ? !row.signed_at : Boolean(row.is_draft),
    documentVersion: row.document_version ?? 1,
    documentNumber: row.document_number ?? '',
    contentHash: row.content_hash ?? '',
    signedFullName: row.signed_full_name,
    signatureData: row.signature_data,
    consentAccepted: row.consent_accepted,
    consentVersion: row.consent_version,
    signedAt: row.signed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toRow(data: Omit<AdvanceDirectives, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) {
  const scopeKey = data.scopeKey || scopeKeyFromPetIds(data.petIds)
  // Ne jamais renvoyer `id` ici : un upsert sur (owner_id, scope_key) avec un ancien id
  // provoque duplicate key sur advance_directives_pkey quand le scope change.
  return {
    owner_id: data.ownerId,
    pet_ids: data.petIds,
    scope_key: scopeKey,
    priority_name: data.priorityName,
    priority_phone: data.priorityPhone,
    priority_relation: data.priorityRelation,
    backup_name: data.backupName,
    backup_phone: data.backupPhone,
    backup_relation: data.backupRelation,
    tertiary_name: data.tertiaryName,
    tertiary_phone: data.tertiaryPhone,
    tertiary_relation: data.tertiaryRelation,
    allow_partner_shelter: data.allowPartnerShelter,
    allow_foster_family: data.allowFosterFamily,
    people_to_notify: data.peopleToNotify,
    special_instructions: data.specialInstructions,
    medication: data.medication,
    feeding_habits: data.feedingHabits,
    daily_habits: data.dailyHabits,
    veterinarian_info: data.veterinarianInfo,
    situations: data.situations ?? [],
    no_referent: Boolean(data.noReferent),
    is_draft: Boolean(data.isDraft),
    document_version: data.documentVersion ?? 1,
    document_number: data.documentNumber ?? '',
    content_hash: data.contentHash ?? '',
    signed_full_name: data.signedFullName,
    signature_data: data.signatureData,
    consent_accepted: data.consentAccepted,
    consent_version: data.consentVersion,
    signed_at: data.signedAt,
    updated_at: new Date().toISOString(),
  }
}

/** Liste tous les jeux de directives du propriétaire. */
export async function fetchAllAdvanceDirectives(ownerId: string): Promise<{
  list: AdvanceDirectives[]
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { list: [], error: null }
  const { data, error } = await getSupabase()
    .from('advance_directives')
    .select('*')
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false })
  if (error) {
    // Fallback ancien schéma (1 seule ligne)
    const single = await fetchAdvanceDirectives(ownerId)
    if (single.directives) return { list: [single.directives], error: null }
    return { list: [], error: single.error }
  }
  return { list: (data as Row[]).map(fromRow), error: null }
}

export async function fetchAdvanceDirectives(ownerId: string): Promise<{
  directives: AdvanceDirectives | null
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { directives: null, error: null }
  const { data, error } = await getSupabase()
    .from('advance_directives')
    .select('*')
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    const msg = error.message || ''
    const missing =
      msg.includes('advance_directives') ||
      error.code === 'PGRST205' ||
      error.code === '42P01'
    if (missing) {
      return {
        directives: null,
        error: 'Table absente : exécutez supabase/migrations/018_advance_directives.sql dans Supabase.',
      }
    }
    return { directives: null, error: msg }
  }
  if (!data) return { directives: null, error: null }
  return { directives: fromRow(data as Row), error: null }
}

export async function upsertAdvanceDirectives(
  data: Omit<AdvanceDirectives, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<{ directives: AdvanceDirectives | null; error: string | null }> {
  if (!isSupabaseConfigured()) {
    return { directives: null, error: 'Supabase non configuré' }
  }
  const row = toRow(data)
  const sb = getSupabase()
  const scopeKey = row.scope_key

  // 1) Ligne existante pour ce scope → UPDATE par id (évite conflit pkey)
  const existing = await sb
    .from('advance_directives')
    .select('id')
    .eq('owner_id', data.ownerId)
    .eq('scope_key', scopeKey)
    .maybeSingle()

  if (!existing.error && existing.data?.id) {
    const { data: saved, error } = await sb
      .from('advance_directives')
      .update(row)
      .eq('id', existing.data.id)
      .select()
      .single()
    if (error) return { directives: null, error: error.message }
    return { directives: fromRow(saved as Row), error: null }
  }

  // 2) Si le formulaire a un id et que le scope n’a pas changé côté DB absente :
  //    tenter update direct (anciennes lignes sans scope_key fiable)
  if (data.id) {
    const byId = await sb
      .from('advance_directives')
      .update(row)
      .eq('id', data.id)
      .eq('owner_id', data.ownerId)
      .select()
      .maybeSingle()
    if (!byId.error && byId.data) {
      return { directives: fromRow(byId.data as Row), error: null }
    }
  }

  // 3) Insert neuf (sans id — gen_random_uuid côté DB)
  let saved
  let error
  ;({ data: saved, error } = await sb.from('advance_directives').insert(row).select().single())

  // Collision concurrente sur (owner_id, scope_key) → re-update
  if (error && /duplicate key|23505/i.test(error.message || '')) {
    const again = await sb
      .from('advance_directives')
      .update(row)
      .eq('owner_id', data.ownerId)
      .eq('scope_key', scopeKey)
      .select()
      .single()
    if (again.error) return { directives: null, error: again.error.message }
    return { directives: fromRow(again.data as Row), error: null }
  }

  // Ancien schéma sans scope_key : upsert sur owner_id
  if (error && /scope_key|PGRST204|42703/i.test(error.message || '')) {
    const legacy = { ...row }
    delete (legacy as { scope_key?: string }).scope_key
    ;({ data: saved, error } = await sb
      .from('advance_directives')
      .upsert(legacy, { onConflict: 'owner_id' })
      .select()
      .single())
  }

  if (error) return { directives: null, error: error.message }
  return { directives: fromRow(saved as Row), error: null }
}

export { emptyAdvanceDirectives, scopeKeyFromPetIds }
