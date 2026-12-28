import { getSupabaseAdmin } from './supabase-admin.js'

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

export async function loadDirectives(ownerId: string, petId?: string | null): Promise<ProAdvanceDirectives | null> {
  const admin = getSupabaseAdmin()
  if (!admin) return null
  const { data, error } = await admin.rpc('pro_advance_directives_json', {
    p_owner_id: ownerId,
    p_pet_id: petId ?? null,
  })
  if (!error && data) return data as ProAdvanceDirectives

  // Fallback si RPC absente : dernière signée (ne plante plus si plusieurs lignes)
  const { data: rows } = await admin
    .from('advance_directives')
    .select(
      'priority_name, priority_phone, priority_relation, backup_name, backup_phone, backup_relation, tertiary_name, tertiary_phone, tertiary_relation, allow_partner_shelter, allow_foster_family, people_to_notify, special_instructions, medication, feeding_habits, daily_habits, veterinarian_info, signed_full_name, signed_at, consent_accepted, pet_ids, scope_key',
    )
    .eq('owner_id', ownerId)
    .eq('consent_accepted', true)
    .order('updated_at', { ascending: false })
    .limit(20)
  const list = (rows || []) as Array<ProAdvanceDirectives & { pet_ids?: string[]; scope_key?: string }>
  if (!list.length) return null
  if (petId) {
    const exact = list.find((r) => r.scope_key === `pet:${petId}`)
    if (exact) return exact
    const lot = list.find((r) => r.scope_key?.startsWith('pets:') && (r.pet_ids || []).includes(petId))
    if (lot) return lot
  }
  return list.find((r) => r.scope_key === 'all' || !(r.pet_ids || []).length) || list[0] || null
}

async function logAccess(input: {
  userId: string
  action: string
  tokenType: 'pet' | 'owner'
  qrToken: string
  petId?: string | null
  ownerId?: string | null
  meta?: Record<string, unknown>
}) {
  const admin = getSupabaseAdmin()
  if (!admin) return
  await admin.from('pro_access_logs').insert({
    user_id: input.userId,
    action: input.action,
    token_type: input.tokenType,
    qr_token: input.qrToken,
    pet_id: input.petId ?? null,
    owner_id: input.ownerId ?? null,
    meta: input.meta ?? {},
  })
}

export async function buildProPetRescueFiche(token: string, userId: string, canTriggerAlert: boolean) {
  const admin = getSupabaseAdmin()
  if (!admin) return { error: 'Base non configurée', data: null }

  const { data: pet } = await admin.from('pets').select('*').eq('qr_token', token).maybeSingle()
  if (!pet) return { error: null, data: null }

  const [{ data: owner }, { data: referents }, directives] = await Promise.all([
    admin
      .from('profiles')
      .select('first_name, last_name, phone')
      .eq('id', pet.owner_id)
      .maybeSingle(),
    admin
      .from('referents')
      .select('priority, first_name, last_name, phone, email')
      .eq('owner_id', pet.owner_id)
      .order('priority'),
    loadDirectives(pet.owner_id as string, pet.id as string),
  ])

  await logAccess({
    userId,
    action: 'view_pet_rescue',
    tokenType: 'pet',
    qrToken: token,
    petId: pet.id,
    ownerId: pet.owner_id,
    meta: { pet_name: pet.name, has_directives: Boolean(directives), via: 'api' },
  })

  return {
    error: null,
    data: {
      kind: 'pet' as const,
      pet: {
        id: pet.id,
        name: pet.name,
        species: pet.species,
        breed: pet.breed,
        sex: pet.sex,
        birth_date: pet.birth_date,
        weight: pet.weight,
        photo: pet.photo,
        allergies: pet.allergies,
        treatments: pet.treatments,
        special_instructions: pet.special_instructions,
        diet: pet.diet,
        vet_name: pet.vet_name,
        vet_phone: pet.vet_phone,
        vet_address: pet.vet_address,
        identification_number: pet.identification_number,
        qr_token: pet.qr_token,
      },
      owner: owner
        ? {
            first_name: owner.first_name,
            last_name: `${String(owner.last_name || '').slice(0, 1)}.`,
            phone: owner.phone,
          }
        : null,
      referents: referents ?? [],
      advance_directives: directives,
      can_trigger_alert: canTriggerAlert,
    },
  }
}

export async function buildProOwnerRescueFiche(token: string, userId: string, canTriggerAlert: boolean) {
  const admin = getSupabaseAdmin()
  if (!admin) return { error: 'Base non configurée', data: null }

  const { data: owner } = await admin
    .from('profiles')
    .select('id, first_name, last_name, qr_token')
    .eq('qr_token', token)
    .eq('role', 'owner')
    .maybeSingle()

  if (!owner) return { error: null, data: null }

  const [{ data: pets }, { data: referents }, directives] = await Promise.all([
    admin
      .from('pets')
      .select(
        'name, species, breed, sex, birth_date, weight, photo, allergies, treatments, special_instructions, diet, vet_name, vet_phone, vet_address, identification_number, qr_token',
      )
      .eq('owner_id', owner.id)
      .order('created_at'),
    admin
      .from('referents')
      .select('priority, first_name, last_name, phone, email, address')
      .eq('owner_id', owner.id)
      .order('priority'),
    loadDirectives(owner.id),
  ])

  await logAccess({
    userId,
    action: 'view_owner_rescue',
    tokenType: 'owner',
    qrToken: token,
    ownerId: owner.id,
    meta: { has_directives: Boolean(directives), via: 'api' },
  })

  return {
    error: null,
    data: {
      kind: 'owner' as const,
      bundle: {
        owner: { first_name: owner.first_name, last_name: owner.last_name },
        pets: pets ?? [],
        referents: referents ?? [],
      },
      advance_directives: directives,
      can_trigger_alert: canTriggerAlert,
    },
  }
}
