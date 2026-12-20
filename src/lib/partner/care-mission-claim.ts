import { fromMissionRow } from '@/lib/partner/api'
import type { AnimalPartnerMission, PartnerMissionStatus } from '@/lib/partner/types'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'

const HIDDEN_KEY = 'securpats.care.hidden'

function hiddenIds(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(HIDDEN_KEY)
    const list = raw ? (JSON.parse(raw) as unknown) : []
    return new Set(Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

export function hideCareMissionLocally(missionId: string) {
  const next = hiddenIds()
  next.add(missionId)
  window.localStorage.setItem(HIDDEN_KEY, JSON.stringify([...next]))
}

export function filterLocallyHiddenCareMissions(list: AnimalPartnerMission[]): AnimalPartnerMission[] {
  const hidden = hiddenIds()
  return list.filter((m) => !hidden.has(m.id) || Boolean(m.partnerId) || m.status !== 'pending')
}

function mapRpcError(message: string): string {
  if (/already_claimed/i.test(message)) return 'Cette mission a déjà été prise en charge.'
  if (/not_claimable/i.test(message)) return 'Cette mission n’est plus disponible.'
  if (/wrong_type/i.test(message)) return 'Cette mission ne correspond pas à votre activité.'
  if (/forbidden/i.test(message)) return 'Vous n’êtes pas autorisé à modifier cette mission.'
  if (/not_found/i.test(message)) return 'Mission introuvable.'
  if (/claim_care_mission|update_care_mission_as_assignee|claimed_by|schema cache/i.test(message)) {
    return 'Base pas à jour : appliquez docs/A_APPLIQUER_SQL_061_care_missions_visible_petsitters.sql'
  }
  return message
}

export async function fetchVisibleCareMissions(): Promise<{
  list: AnimalPartnerMission[]
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { list: [], error: null }
  const { data, error } = await getSupabase()
    .from('animal_partner_missions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(80)
  if (error) {
    if (/claimed_by|schema cache/i.test(error.message)) {
      return {
        list: [],
        error: 'Base pas à jour : appliquez docs/A_APPLIQUER_SQL_061_care_missions_visible_petsitters.sql',
      }
    }
    return { list: [], error: error.message }
  }
  return {
    list: filterLocallyHiddenCareMissions(((data || []) as never[]).map((row) => fromMissionRow(row as never))),
    error: null,
  }
}

export async function claimCareMission(missionId: string): Promise<{
  mission: AnimalPartnerMission | null
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { mission: null, error: 'Supabase non configuré' }
  const { data, error } = await getSupabase().rpc('claim_care_mission', { p_mission_id: missionId })
  if (error) return { mission: null, error: mapRpcError(error.message) }
  const mission = data ? fromMissionRow(data as never) : null
  const { notifyCareMission } = await import('@/lib/partner/care-mission-notify')
  await notifyCareMission(missionId, 'status')
  return { mission, error: null }
}

export async function updateCareMissionAsAssignee(
  missionId: string,
  status: PartnerMissionStatus,
): Promise<{ mission: AnimalPartnerMission | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { mission: null, error: 'Supabase non configuré' }
  const { data, error } = await getSupabase().rpc('update_care_mission_as_assignee', {
    p_mission_id: missionId,
    p_status: status,
  })
  if (error) return { mission: null, error: mapRpcError(error.message) }
  const mission = data ? fromMissionRow(data as never) : null
  const { notifyCareMission } = await import('@/lib/partner/care-mission-notify')
  await notifyCareMission(missionId, 'status')
  return { mission, error: null }
}

export function isOpenCareProposal(mission: AnimalPartnerMission): boolean {
  return mission.status === 'pending' || mission.status === 'proposed'
}
