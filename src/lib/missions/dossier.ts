import { getSupabase } from '@/lib/supabase/client'

export type MissionDossier = {
  kind: string
  mission_id: string
  status: string
  referent: {
    first_name?: string
    last_name?: string
    phone?: string
    address?: string
    relation?: string
  } | null
  intervention_address?: string
  owner: {
    first_name?: string
    last_name?: string
    phone?: string
    address?: string
    home_access_notes?: string
  } | null
  pets: Array<{
    id: string
    name: string
    species: string
    breed: string
    sex: string
    photo: string | null
    allergies: string
    treatments: string
    diet: string
    special_instructions: string
    vet_name: string
    vet_phone: string
    vet_address: string
  }>
  care_notes: string
}

export async function fetchAssignedMissionDossier(
  kind: 'classic' | 'care',
  missionId: string,
): Promise<{ dossier: MissionDossier | null; error: string | null }> {
  const { data, error } = await getSupabase().rpc('get_assigned_mission_dossier', {
    p_kind: kind,
    p_mission_id: missionId,
  })
  if (error) return { dossier: null, error: error.message }
  return { dossier: (data || null) as MissionDossier | null, error: null }
}
