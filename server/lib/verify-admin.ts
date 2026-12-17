import { createClient } from '@supabase/supabase-js'

function anonClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function serviceClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return null
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function configuredAdminEmails(): Set<string> {
  const raw = [
    process.env.ADMIN_EMAIL,
    process.env.VITE_ADMIN_EMAIL,
    'admin@securpats.fr',
    'contact@securpats.fr',
  ]
  return new Set(
    raw
      .map(v => String(v || '').trim().toLowerCase())
      .filter(v => v.includes('@')),
  )
}

export async function verifyAdmin(
  authHeader: string | undefined,
): Promise<{ valid: true; userId: string } | { valid: false; error: string }> {
  const supabase = anonClient()
  if (!supabase) {
    return { valid: false, error: 'Authentification serveur non configurée' }
  }

  if (!authHeader?.startsWith('Bearer ')) {
    return { valid: false, error: 'Token d\'authentification manquant' }
  }

  const token = authHeader.slice(7)
  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) {
    return { valid: false, error: 'Session invalide ou expirée' }
  }

  const email = user.email?.toLowerCase() || ''
  if (email && configuredAdminEmails().has(email)) {
    return { valid: true, userId: user.id }
  }

  // Lecture rôle via service role (évite les faux négatifs RLS sur profiles)
  const admin = serviceClient()
  const reader = admin || supabase
  const { data: profile } = await reader
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role === 'admin') {
    return { valid: true, userId: user.id }
  }

  return { valid: false, error: 'Accès administrateur requis' }
}
