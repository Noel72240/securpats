import { notifyCareMission } from '@/lib/partner/care-mission-notify'
import { fromMissionRow } from '@/lib/partner/api'
import type { AnimalPartnerMission, CareMissionUrgency, PartnerMissionStatus } from '@/lib/partner/types'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'

export const CARE_URGENCY_OPTIONS: { id: CareMissionUrgency; label: string }[] = [
  { id: 'low', label: 'Faible' },
  { id: 'normal', label: 'Normale' },
  { id: 'high', label: 'Élevée' },
  { id: 'critical', label: 'Critique' },
]

export const CARE_PROFESSION_OPTIONS = [
  { id: 'petsitter', label: 'Pet-sitter' },
  { id: 'boarding', label: 'Pension' },
  { id: 'trainer', label: 'Éducateur canin' },
  { id: 'shelter', label: 'Refuge' },
  { id: 'transport', label: 'Transport animalier' },
  { id: 'nac', label: 'Spécialiste NAC' },
  { id: 'other', label: 'Autre professionnel' },
] as const

export const CARE_STATUS_OPTIONS: { id: PartnerMissionStatus; label: string }[] = [
  { id: 'pending', label: 'En attente de prise en charge' },
  { id: 'proposed', label: 'Proposée à un partenaire' },
  { id: 'accepted', label: 'Acceptée' },
  { id: 'refused', label: 'Refusée' },
  { id: 'in_progress', label: 'En cours' },
  { id: 'animal_secured', label: 'Animal sécurisé' },
  { id: 'completed', label: 'Terminée' },
  { id: 'cancelled', label: 'Annulée' },
]

export function careStatusLabel(status: string): string {
  return CARE_STATUS_OPTIONS.find((s) => s.id === status)?.label ?? status
}

export function careUrgencyLabel(urgency: string): string {
  return CARE_URGENCY_OPTIONS.find((u) => u.id === urgency)?.label ?? urgency
}

export function careProfessionLabel(id: string): string {
  return CARE_PROFESSION_OPTIONS.find((p) => p.id === id)?.label ?? (id || '—')
}

export type OwnerSearchHit = {
  id: string
  label: string
  email: string
  phone: string
  pets: { id: string; name: string }[]
}

export async function searchOwnersForCareMission(query: string): Promise<{
  list: OwnerSearchHit[]
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { list: [], error: null }
  const q = query.trim()
  if (q.length < 2) return { list: [], error: null }
  const { data, error } = await getSupabase().rpc('search_owners_for_care_mission', { p_query: q })
  if (error) return { list: [], error: error.message }
  const list = ((data || []) as Array<{
    id: string
    label: string
    email: string
    phone: string
    pets: unknown
  }>).map((row) => ({
    id: row.id,
    label: row.label,
    email: row.email,
    phone: row.phone ?? '',
    pets: Array.isArray(row.pets)
      ? row.pets.flatMap((pet) => {
          if (!pet || typeof pet !== 'object') return []
          const p = pet as { id?: string; name?: string }
          if (!p.id) return []
          return [{ id: p.id, name: p.name || 'Animal' }]
        })
      : [],
  }))
  return { list, error: null }
}

export type CreateCareMissionInput = {
  partnerId: string | null
  ownerId: string | null
  ownerLabel: string
  petIds: string[]
  animalsLabel: string
  motif: string
  urgency: CareMissionUrgency
  locationText: string
  scheduledAt: string | null
  durationLabel: string
  professionalType: string
  extraNotes: string
  triggeredBy: string
  triggeredByLabel: string
  triggeredByRole: 'admin' | 'pro'
}

export async function createCareMission(
  input: CreateCareMissionInput,
): Promise<{ mission: AnimalPartnerMission | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { mission: null, error: 'Supabase non configuré' }
  const status: PartnerMissionStatus = input.partnerId ? 'proposed' : 'pending'
  const now = new Date().toISOString()
  const { data, error } = await getSupabase()
    .from('animal_partner_missions')
    .insert({
      partner_id: input.partnerId,
      owner_id: input.ownerId,
      pet_id: input.petIds[0] ?? null,
      status,
      location_text: input.locationText.trim(),
      motif: input.motif.trim(),
      urgency: input.urgency,
      professional_type: input.professionalType,
      scheduled_at: input.scheduledAt,
      duration_label: input.durationLabel.trim(),
      extra_notes: input.extraNotes.trim(),
      owner_label: input.ownerLabel.trim(),
      animals_label: input.animalsLabel.trim(),
      pet_ids: input.petIds,
      triggered_by: input.triggeredBy,
      triggered_by_label: input.triggeredByLabel.trim(),
      triggered_by_role: input.triggeredByRole,
      status_log: [{ at: now, to: status, by: input.triggeredByLabel.trim() || input.triggeredByRole }],
      meta: { financial_commitment: false },
      updated_at: now,
    })
    .select('*')
    .single()
  if (error) {
    if (/column|status_check|schema cache/i.test(error.message)) {
      return {
        mission: null,
        error: 'Base pas à jour : appliquez docs/A_APPLIQUER_SQL_055_care_mission_coordination.sql',
      }
    }
    return { mission: null, error: error.message }
  }
  const mission = fromMissionRow(data as never)
  await notifyCareMission(mission.id, 'created')
  return { mission, error: null }
}

export async function fetchCareMissions(): Promise<{
  list: AnimalPartnerMission[]
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { list: [], error: null }
  const { data, error } = await getSupabase()
    .from('animal_partner_missions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) return { list: [], error: error.message }
  return { list: ((data || []) as never[]).map((row) => fromMissionRow(row as never)), error: null }
}
