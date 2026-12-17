import { apiUrl } from '@/lib/platform'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'

/** Email admin (et partenaire si la mission lui est proposée). N’empêche pas l’enregistrement. */
export async function notifyCareMission(
  missionId: string,
  event: 'created' | 'status',
): Promise<void> {
  if (!isSupabaseConfigured()) return
  try {
    const { data } = await getSupabase().auth.getSession()
    const token = data.session?.access_token
    if (!token) return
    await fetch(apiUrl('/api/emergency/alert'), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'care-mission-notify', missionId, event }),
    })
  } catch {
    /* la mission reste enregistrée même si l’email échoue */
  }
}
