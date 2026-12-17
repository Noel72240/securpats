import { apiUrl } from '@/lib/platform'
import { getSupabase } from '@/lib/supabase/client'
import { getSessionUser } from '@/lib/supabase/auth'
import type { User } from '@/types'

/**
 * Connexion espace pro par identifiant (pas d’email / pas de boîte mail).
 */
export async function loginProWithIdentifier(
  loginId: string,
  password: string,
): Promise<{ user: User | null; error: string | null }> {
  try {
    const res = await fetch(apiUrl('/api/emergency/alert'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'pro-login',
        loginId,
        password,
      }),
    })
    const payload = (await res.json().catch(() => ({}))) as {
      error?: string
      session?: {
        access_token: string
        refresh_token: string
      }
    }
    if (!res.ok || !payload.session?.access_token || !payload.session.refresh_token) {
      return { user: null, error: payload.error || 'Identifiant ou mot de passe incorrect.' }
    }

    const { error: sessionError } = await getSupabase().auth.setSession({
      access_token: payload.session.access_token,
      refresh_token: payload.session.refresh_token,
    })
    if (sessionError) {
      return { user: null, error: sessionError.message }
    }

    const { user, error } = await getSessionUser()
    if (error || !user) {
      return { user: null, error: error || 'Profil introuvable' }
    }
    return { user, error: null }
  } catch {
    return { user: null, error: 'Erreur réseau' }
  }
}
