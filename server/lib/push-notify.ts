import { getSupabaseAdmin } from './supabase-admin.js'
import { isFcmConfigured, sendFcmToTokens, type FcmSendResult } from './fcm.js'

export async function getPushTokensForUserIds(userIds: string[]): Promise<string[]> {
  const admin = getSupabaseAdmin()
  if (!admin || !userIds.length) return []
  const { data, error } = await admin
    .from('push_devices')
    .select('token')
    .in('user_id', userIds)
  if (error || !data) return []
  return data.map(r => r.token).filter(Boolean)
}

export async function getPushTokensForEmails(emails: string[]): Promise<string[]> {
  const admin = getSupabaseAdmin()
  const cleaned = [...new Set(emails.map(e => e.trim().toLowerCase()).filter(Boolean))]
  if (!admin || !cleaned.length) return []

  const { data: profiles, error } = await admin
    .from('profiles')
    .select('id, email')
    .in('email', cleaned)
  if (error || !profiles?.length) return []

  return getPushTokensForUserIds(profiles.map(p => p.id))
}

export async function sendPushToUserIds(
  userIds: string[],
  payload: { title: string; body: string; data?: Record<string, string> },
): Promise<FcmSendResult> {
  if (!isFcmConfigured()) {
    return { sent: 0, failed: 0, errors: ['FCM non configuré'] }
  }
  const tokens = await getPushTokensForUserIds(userIds)
  return sendFcmToTokens(tokens, payload)
}

export async function sendPushToEmails(
  emails: string[],
  payload: { title: string; body: string; data?: Record<string, string> },
): Promise<FcmSendResult> {
  if (!isFcmConfigured()) {
    return { sent: 0, failed: 0, errors: ['FCM non configuré'] }
  }
  const tokens = await getPushTokensForEmails(emails)
  return sendFcmToTokens(tokens, payload)
}
