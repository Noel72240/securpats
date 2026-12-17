/**
 * Supprime le compte propriétaire Johanna s'il existe, puis le recrée
 * avec abonnement annuel payant actif (comme VIP / payé).
 */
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

function buildOwnerQrToken(firstName, userId) {
  const slug =
    String(firstName || '')
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'proprietaire'
  return `famille-${slug}-${userId.replace(/-/g, '').slice(0, 8)}`
}

const env = { ...loadEnv('.env'), ...loadEnv('.env.local') }
const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing Supabase credentials')
  process.exit(1)
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const email = 'hayerjohanna7+proprietaire@gmail.com'
const password = 'Hayer72'
const firstName = 'Johanna'
const lastName = 'Hayer'
const phone = '0600000000'
const OWNER_PRICE = 49.99
const today = new Date().toISOString().slice(0, 10)
const renewal = '2027-12-02'

async function deleteUserCompletely(userId) {
  // Nettoyage données liées (au cas où cascade incomplet)
  const tables = [
    ['invoices', 'owner_id'],
    ['subscriptions', 'owner_id'],
    ['advance_directives', 'owner_id'],
    ['documents', 'owner_id'],
    ['referents', 'owner_id'],
    ['pets', 'owner_id'],
    ['activities', 'owner_id'],
    ['missions', 'owner_id'],
  ]
  for (const [table, col] of tables) {
    const { error } = await admin.from(table).delete().eq(col, userId)
    if (error && !/does not exist|schema cache/i.test(error.message || '')) {
      console.warn('CLEAN', table, error.message)
    }
  }
  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error) throw error
}

const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
const existing = listed?.users?.find(u => (u.email || '').toLowerCase() === email.toLowerCase())

if (existing) {
  console.log('DELETE_EXISTING', existing.id, existing.email)
  await deleteUserCompletely(existing.id)
  console.log('DELETED')
} else {
  console.log('NO_EXISTING_OWNER')
}

const { data: created, error: createErr } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: {
    first_name: firstName,
    last_name: lastName,
    phone,
    role: 'owner',
  },
})
if (createErr || !created.user) {
  console.error('CREATE', createErr)
  process.exit(1)
}

const userId = created.user.id
const qr = buildOwnerQrToken(firstName, userId)
console.log('USER_CREATED', userId)

const { error: profileErr } = await admin.from('profiles').upsert({
  id: userId,
  email,
  first_name: firstName,
  last_name: lastName,
  phone,
  role: 'owner',
  must_change_password: false,
  identity_verified: true,
  identity_verified_at: new Date().toISOString(),
  id_document_path: 'manual/vip-grant/id-document.pdf',
  proof_of_address_path: 'manual/vip-grant/proof-of-address.pdf',
  qr_token: qr,
  address: 'France',
})
if (profileErr) {
  console.error('PROFILE', profileErr)
  process.exit(1)
}
console.log('PROFILE_OK')

const { data: sub, error: subErr } = await admin
  .from('subscriptions')
  .insert({
    owner_id: userId,
    plan: 'yearly',
    status: 'active',
    price: OWNER_PRICE,
    start_date: today,
    renewal_date: renewal,
    auto_renew: true,
    stripe_customer_id: 'manual_owner_grant',
    stripe_subscription_id: `manual_owner_${userId.slice(0, 8)}`,
  })
  .select('id')
  .single()
if (subErr) {
  console.error('SUB', subErr)
  process.exit(1)
}
console.log('SUB_CREATED', sub.id)

const { error: invErr } = await admin.from('invoices').insert({
  owner_id: userId,
  amount: OWNER_PRICE,
  date: today,
  status: 'paid',
  plan: 'yearly',
  stripe_invoice_id: `manual_owner_inv_${userId.slice(0, 8)}`,
})
if (invErr) {
  console.error('INVOICE', invErr)
  process.exit(1)
}
console.log('INVOICE_CREATED')

// Test login + RLS
const anon = createClient(url, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
const login = await anon.auth.signInWithPassword({ email, password })
if (login.error || !login.data.session) {
  console.error('LOGIN_FAIL', login.error)
  process.exit(1)
}
const uid = login.data.user.id
const [{ data: profile }, { data: subs }, { data: invs }] = await Promise.all([
  anon.from('profiles').select('role, identity_verified, qr_token').eq('id', uid).maybeSingle(),
  anon.from('subscriptions').select('plan, status, renewal_date').eq('owner_id', uid),
  anon.from('invoices').select('plan, status').eq('owner_id', uid),
])
console.log('LOGIN_OK')
console.log('RLS_PROFILE', profile)
console.log('RLS_SUBS', subs)
console.log('RLS_INVOICES', invs)
await anon.auth.signOut()

console.log('---')
console.log('LOGIN_URL https://www.securpats.fr/connexion')
console.log('EMAIL', email)
console.log('PASSWORD', password)
console.log('PLAN yearly ACTIVE until', renewal)
console.log('OK Compte propriétaire recréé (payant actif)')
