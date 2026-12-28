import { getSupabaseSafe } from '@/lib/supabase/client'
import { apiUrl } from '@/lib/platform'

export type TriggerEmergencyResult = {
  ok: boolean
  alertId?: string
  referentsCount?: number
  emailsSent?: number
  smsSent?: number
  emailConfigured?: boolean
  smsConfigured?: boolean
  error?: string
}

export type ConfirmPreview = {
  pet_name: string
  description: string
  status: string
  referent_first_name: string
  referent_last_name: string
  already_confirmed: boolean
  alert_confirmed: boolean
  confirmed_by?: string
  response_status?: string | null
}

async function postAlert(body: Record<string, unknown>, authToken?: string): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  const response = await fetch(apiUrl('/api/emergency/alert'), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })

  const text = await response.text()
  let data: Record<string, unknown>
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`Réponse serveur invalide (${response.status})`)
  }

  if (!response.ok) {
    throw new Error((data.error as string) || 'Échec de la requête urgence')
  }
  return data
}

export async function triggerEmergencyFromOwner(data: {
  userId: string
  ownerEmail: string
  petId: string
  description: string
}): Promise<TriggerEmergencyResult> {
  const supabase = getSupabaseSafe()
  if (!supabase) return { ok: false, error: 'Supabase non configuré' }

  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token
  if (!token) return { ok: false, error: 'Session expirée — reconnectez-vous' }

  try {
    const result = await postAlert({
      action: 'trigger',
      source: 'owner',
      userId: data.userId,
      ownerEmail: data.ownerEmail,
      petId: data.petId,
      description: data.description,
    }, token)

    return {
      ok: true,
      alertId: result.alertId as string,
      referentsCount: result.referentsCount as number,
      emailsSent: result.emailsSent as number,
      smsSent: result.smsSent as number,
      emailConfigured: result.emailConfigured as boolean,
      smsConfigured: result.smsConfigured as boolean,
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erreur inconnue' }
  }
}

export async function triggerEmergencyFromQr(data: {
  tokenType: 'owner' | 'pet'
  token: string
  petQrToken?: string
  description?: string
}): Promise<TriggerEmergencyResult> {
  try {
    const result = await postAlert({
      action: 'trigger',
      source: 'public',
      tokenType: data.tokenType,
      token: data.token,
      petQrToken: data.petQrToken,
      description: data.description || '',
    })

    return {
      ok: true,
      alertId: result.alertId as string,
      referentsCount: result.referentsCount as number,
      emailsSent: result.emailsSent as number,
      smsSent: result.smsSent as number,
      emailConfigured: result.emailConfigured as boolean,
      smsConfigured: result.smsConfigured as boolean,
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erreur inconnue' }
  }
}

export type ReferentRescueFiche = {
  petName: string
  description: string
  confirmedBy: string
  confirmedAt: string | null
  referentName: string
  pet: {
    id: string
    name: string
    species: string
    breed: string
    sex: string
    birth_date: string
    weight: number | null
    photo: string | null
    color: string
    distinctive_marks: string
    allergies: string
    treatments: string
    special_instructions: string
    diet: string
    vet_name: string
    vet_phone: string
    vet_address: string
    identification_number: string
    sp_code: string
  }
  owner: { first_name: string; last_name: string; phone: string } | null
  referents: Array<{
    priority: number
    first_name: string
    last_name: string
    phone: string
    email: string
  }>
  advance_directives: import('@/lib/pro/services').ProAdvanceDirectives | null
}

export async function fetchReferentRescueFiche(
  confirmToken: string,
): Promise<{ ok: true; data: ReferentRescueFiche } | { ok: false; error: string }> {
  try {
    const response = await fetch(apiUrl('/api/emergency/alert'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'fiche', confirmToken }),
    })
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string
      data?: ReferentRescueFiche
    }
    if (!response.ok || !payload.data) {
      return { ok: false, error: payload.error || 'Fiche indisponible' }
    }
    return { ok: true, data: payload.data }
  } catch {
    return { ok: false, error: 'Impossible de charger la fiche de secours.' }
  }
}

export async function fetchConfirmPreview(confirmToken: string): Promise<ConfirmPreview | null> {
  try {
    const result = await postAlert({ action: 'status', confirmToken })
    return result.preview as ConfirmPreview
  } catch {
    return null
  }
}

export async function confirmEmergency(confirmToken: string) {
  try {
    return await postAlert({ action: 'confirm', confirmToken })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erreur inconnue' }
  }
}

export async function respondEmergency(
  confirmToken: string,
  responseStatus: 'later' | 'unavailable',
) {
  try {
    return await postAlert({ action: 'respond', confirmToken, responseStatus }) as {
      ok?: boolean
      error?: string
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erreur inconnue' }
  }
}
