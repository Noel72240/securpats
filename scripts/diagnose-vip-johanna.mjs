import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'fs'

function loadEnv(path) {
  const out = {}
  if (!existsSync(path)) return out
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#') || !t.includes('=')) continue
    const i = t.indexOf('=')
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')
  }
  return out
}

const env = { ...loadEnv('.env'), ...loadEnv('.env.local') }
const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const service = env.SUPABASE_SERVICE_ROLE_KEY
const anon = env.VITE_SUPABASE_ANON_KEY
const admin = createClient(url, service, { auth: { persistSession: false } })
const client = createClient(url, anon, { auth: { persistSession: false } })

const emails = ['hayerjohanna7@gmail.com', 'hayerjohanna7+proprietaire@gmail.com']
const password = 'Hayer72'

for (const email of emails) {
  console.log('\n===', email, '===')
  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const authUser = listed?.users?.find(u => (u.email || '').toLowerCase() === email.toLowerCase())
  console.log('AUTH', authUser ? {
    id: authUser.id,
    email: authUser.email,
    confirmed: Boolean(authUser.email_confirmed_at),
    banned: authUser.banned_until || null,
    meta_role: authUser.user_metadata?.role,
  } : 'MISSING')

  if (!authUser) continue

  const { data: profile, error: pErr } = await admin.from('profiles').select('*').eq('id', authUser.id).maybeSingle()
  console.log('PROFILE', pErr?.message || {
    role: profile?.role,
    must_change_password: profile?.must_change_password,
    identity_verified: profile?.identity_verified,
    email: profile?.email,
  })

  const { data: ps } = await admin.from('petsitter_profiles').select('id, verified, id_document_path, proof_of_address_path').eq('user_id', authUser.id).maybeSingle()
  console.log('PETSITTER_PROFILE', ps || 'NONE')

  const { data: subs } = await admin.from('subscriptions').select('id, plan, status, renewal_date').eq('owner_id', authUser.id)
  console.log('SUBSCRIPTIONS', subs || [])

  const { data: inv } = await admin.from('invoices').select('id, plan, status, amount').eq('owner_id', authUser.id)
  console.log('INVOICES', inv || [])

  const login = await client.auth.signInWithPassword({ email, password })
  console.log('LOGIN_TEST', login.error ? `FAIL: ${login.error.message}` : `OK session=${Boolean(login.data.session)} role_meta=${login.data.user?.user_metadata?.role}`)
  if (login.data.session) await client.auth.signOut()
}
