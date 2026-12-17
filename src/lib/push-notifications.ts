/**
 * Push natives via Capacitor + FCM (gratuit Firebase).
 * Sans google-services.json Android, l’init échoue silencieusement — l’app reste utilisable.
 */
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { apiUrl, isNativeApp } from '@/lib/platform'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'

const TOKEN_KEY = 'securpats_push_token'

async function syncTokenToSupabase(token: string): Promise<void> {
  if (!isSupabaseConfigured()) return
  try {
    const supabase = getSupabase()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'
    const { error } = await supabase.from('push_devices').upsert(
      {
        user_id: user.id,
        token,
        platform,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'token' },
    )
    if (error) console.warn('[push] sync token', error.message)
  } catch (e) {
    console.warn('[push] sync unavailable', e)
  }
}

export async function initPushNotifications(): Promise<void> {
  if (!isNativeApp()) return

  try {
    const { PushNotifications } = await import('@capacitor/push-notifications')

    const perm = await PushNotifications.requestPermissions()
    if (perm.receive !== 'granted') return

    await PushNotifications.register()

    PushNotifications.addListener('registration', async ({ value }) => {
      if (!value) return
      await Preferences.set({ key: TOKEN_KEY, value })
      await syncTokenToSupabase(value)
    })

    PushNotifications.addListener('registrationError', err => {
      console.warn('[push] registrationError', err)
    })

    PushNotifications.addListener('pushNotificationActionPerformed', notification => {
      const data = notification.notification.data as Record<string, string> | undefined
      const path = data?.path || data?.url
      if (path && typeof path === 'string') {
        const route = path.startsWith('http')
          ? (() => {
              try {
                return new URL(path).pathname + new URL(path).search
              } catch {
                return null
              }
            })()
          : path.startsWith('/')
            ? path
            : `/${path}`
        if (route) {
          window.history.pushState({}, '', route)
          window.dispatchEvent(new PopStateEvent('popstate'))
        }
      }
    })

    // Si un token était déjà stocké (reconnexion), le resynchroniser
    const existing = await getStoredPushToken()
    if (existing) await syncTokenToSupabase(existing)
  } catch (e) {
    // Plugin absent ou FCM non configuré — OK, on reste sur l’email
    console.warn('[push] unavailable', e)
  }
}

export async function getStoredPushToken(): Promise<string | null> {
  try {
    const { value } = await Preferences.get({ key: TOKEN_KEY })
    return value
  } catch {
    return null
  }
}

/** À appeler après login pour lier le token FCM au compte. */
export async function resyncStoredPushToken(): Promise<void> {
  if (!isNativeApp()) return
  const token = await getStoredPushToken()
  if (token) await syncTokenToSupabase(token)
}

/** Renvoie une push de test via l’API (nécessite FIREBASE_SERVICE_ACCOUNT_JSON sur Vercel). */
export async function requestPushTest(): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase non configuré' }
  }
  try {
    const supabase = getSupabase()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) return { ok: false, error: 'Connectez-vous pour tester' }

    // Resync token avant le test
    const token = await getStoredPushToken()
    if (token) await syncTokenToSupabase(token)

    const res = await fetch(apiUrl('/api/emergency/alert'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        action: 'push-test',
        userId: session.user.id,
        email: session.user.email,
      }),
    })
    const body = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean }
    if (!res.ok) return { ok: false, error: body.error || `Erreur ${res.status}` }
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Échec test push' }
  }
}
