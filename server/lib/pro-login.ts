import { createClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from './supabase-admin.js'

/** Identifiant pro → email technique (pas une boîte mail réelle). */
export function normalizeProLoginId(raw: string): string | null {
  const id = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
  if (id.length < 3 || id.length > 40) return null
  return id
}

export function technicalEmailForProLoginId(loginId: string): string {
  return `pro.${loginId}@securpats.auth`
}

export function isProTechnicalEmail(email: string): boolean {
  return /^pro\.[a-z0-9._-]+@securpats\.auth$/i.test(String(email || '').trim())
}

/**
 * Connexion pro par identifiant (sans boîte mail).
 * Retourne une session Supabase à poser côté client.
 */
export async function loginProWithIdentifier(
  loginIdRaw: string,
  password: string,
): Promise<
  | {
      ok: true
      access_token: string
      refresh_token: string
      expires_in: number
      expires_at?: number
      token_type: string
      userId: string
      loginId: string
    }
  | { ok: false; error: string }
> {
  const loginId = normalizeProLoginId(loginIdRaw)
  if (!loginId) return { ok: false, error: 'Identifiant invalide' }
  if (!password || password.length < 6) return { ok: false, error: 'Mot de passe incorrect' }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anon || !serviceKey) {
    return { ok: false, error: 'Auth serveur non configurée' }
  }

  const admin = getSupabaseAdmin()
  if (!admin) return { ok: false, error: 'Auth serveur non configurée' }

  let email = technicalEmailForProLoginId(loginId)

  // 1) Colonne login_id si migration 044 appliquée
  const { data: byLoginId } = await admin
    .from('pro_profiles')
    .select('user_id')
    .eq('login_id', loginId)
    .maybeSingle()

  if (byLoginId?.user_id) {
    const { data: profile } = await admin
      .from('profiles')
      .select('email, role')
      .eq('id', byLoginId.user_id)
      .maybeSingle()
    if (!profile || profile.role !== 'pro_rescue') {
      return { ok: false, error: 'Identifiant ou mot de passe incorrect' }
    }
    email = profile.email
  } else {
    // 2) Convention email technique
    const { data: profile } = await admin
      .from('profiles')
      .select('id, email, role')
      .eq('email', email)
      .maybeSingle()

    if (!profile || profile.role !== 'pro_rescue') {
      // 3) Anciens comptes email libres : metadata login_id
      const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
      const users = listed?.users ?? []
      const match = users.find(u => {
        const meta = (u.user_metadata || {}) as Record<string, unknown>
        return (
          String(meta.login_id || '').toLowerCase() === loginId ||
          String(meta.pro_login_id || '').toLowerCase() === loginId
        )
      })
      if (!match?.email) {
        return { ok: false, error: 'Identifiant ou mot de passe incorrect' }
      }
      const { data: p2 } = await admin
        .from('profiles')
        .select('role')
        .eq('id', match.id)
        .maybeSingle()
      if (p2?.role !== 'pro_rescue') {
        return { ok: false, error: 'Identifiant ou mot de passe incorrect' }
      }
      email = match.email
    }
  }

  const anonClient = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await anonClient.auth.signInWithPassword({ email, password })
  if (error || !data.session || !data.user) {
    return { ok: false, error: 'Identifiant ou mot de passe incorrect' }
  }

  const { data: pro } = await admin
    .from('pro_profiles')
    .select('validated_at')
    .eq('user_id', data.user.id)
    .maybeSingle()

  if (!pro?.validated_at) {
    await anonClient.auth.signOut()
    return { ok: false, error: 'Compte professionnel non validé' }
  }

  return {
    ok: true,
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_in: data.session.expires_in,
    expires_at: data.session.expires_at,
    token_type: data.session.token_type,
    userId: data.user.id,
    loginId,
  }
}
