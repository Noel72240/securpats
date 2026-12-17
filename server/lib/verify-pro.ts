import { createClient } from '@supabase/supabase-js'

function readJwtAal(accessToken: string): string {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return 'aal1'
    const json = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
    const data = JSON.parse(json) as { aal?: string }
    return data.aal === 'aal2' ? 'aal2' : 'aal1'
  } catch {
    return 'aal1'
  }
}

async function verifyProBase(
  authorization: string | string[] | undefined,
  opts: { requireAlert: boolean; requireMfa: boolean },
): Promise<
  | { ok: true; userId: string; permissionLevel: string }
  | { ok: false; error: string }
> {
  const header = Array.isArray(authorization) ? authorization[0] : authorization
  if (!header?.startsWith('Bearer ')) {
    return { ok: false, error: 'Authentification requise' }
  }
  const token = header.slice(7).trim()
  if (!token) return { ok: false, error: 'Authentification requise' }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anon || !serviceKey) {
    return { ok: false, error: 'Auth serveur non configurée' }
  }

  const userClient = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: userData, error: userErr } = await userClient.auth.getUser(token)
  if (userErr || !userData.user) {
    return { ok: false, error: 'Session invalide' }
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const userId = userData.user.id

  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('id', userId)
    .maybeSingle()

  if (!profile) return { ok: false, error: 'Profil introuvable' }

  if (profile.role === 'admin') {
    return { ok: true, userId, permissionLevel: 'org_admin' }
  }

  if (profile.role !== 'pro_rescue') {
    return { ok: false, error: 'Réservé aux professionnels habilités' }
  }

  const { data: pro } = await admin
    .from('pro_profiles')
    .select('permission_level, validated_at, mfa_required, org_id')
    .eq('user_id', userId)
    .maybeSingle()

  if (!pro?.validated_at) {
    return { ok: false, error: 'Compte professionnel non validé' }
  }

  if (pro.org_id) {
    const { data: org } = await admin
      .from('pro_organizations')
      .select('validated_at')
      .eq('id', pro.org_id)
      .maybeSingle()
    if (!org?.validated_at) {
      return { ok: false, error: 'Organisation non validée' }
    }
  }

  if (opts.requireAlert && pro.permission_level !== 'alert' && pro.permission_level !== 'org_admin') {
    return { ok: false, error: 'Permission insuffisante pour déclencher une alerte' }
  }

  if (opts.requireMfa && pro.mfa_required && readJwtAal(token) !== 'aal2') {
    return {
      ok: false,
      error: 'Authentification à deux facteurs (2FA) requise',
    }
  }

  return { ok: true, userId, permissionLevel: pro.permission_level }
}

/** Lecture fiche QR (référents / directives) — MFA si mfa_required. */
export async function verifyProRescueUser(authorization: string | string[] | undefined) {
  return verifyProBase(authorization, { requireAlert: false, requireMfa: true })
}

/** Déclenchement alerte — permission alert + MFA. */
export async function verifyProAlertUser(authorization: string | string[] | undefined) {
  return verifyProBase(authorization, { requireAlert: true, requireMfa: true })
}
