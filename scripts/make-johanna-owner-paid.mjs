/**
 * hayerjohanna7@gmail.com = compte PROPRIÉTAIRE payant (annuel actif).
 * Supprime l'alias +proprietaire et convertit le compte principal.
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
const anonKey = env.VITE_SUPABASE_ANON_KEY
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

const email = 'hayerjohanna7@gmail.com'
const aliasEmail = 'hayerjohanna7+proprietaire@gmail.com'
const password = 'Hayer72'
const firstName = 'Johanna'
const lastName = 'Hayer'
const phone = '0600000000'
const today = new Date().toISOString().slice(0, 10)
const renewal = '2027-12-02'

async function findUser(mail) {
  const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  return data?.users?.find(u => (u.email || '').toLowerCase() === mail.toLowerCase()) || null
}

async function wipeUserData(userId) {
  const pairs = [
    ['invoices', 'owner_id'],
    ['subscriptions', 'owner_id'],
    ['advance_directives', 'owner_id'],
    ['documents', 'owner_id'],
    ['referents', 'owner_id'],
    ['pets', 'owner_id'],
    ['activities', 'owner_id'],
    ['missions', 'owner_id'],
    ['petsitter_profiles', 'user_id'],
  ]
  for (const [table, col] of pairs) {
    const { error } = await admin.from(table).delete().eq(col, userId)
    if (error && !/does not exist|schema cache/i.test(error.message || '')) {
      console.warn('CLEAN', table, error.message)
    }
  }
}

// 1) Supprimer l'alias propriétaire
const alias = await findUser(aliasEmail)
if (alias) {
  console.log('DELETE_ALIAS', alias.id)
  await wipeUserData(alias.id)
  const { error } = await admin.auth.admin.deleteUser(alias.id)
  if (error) {
    console.error('DELETE_ALIAS_ERR', error)
    process.exit(1)
  }
  console.log('ALIAS_DELETED')
} else {
  console.log('ALIAS_NONE')
}

// 2) Compte principal → propriétaire payant
let user = await findUser(email)
if (!user) {
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: firstName, last_name: lastName, phone, role: 'owner' },
  })
  if (error || !created.user) {
    console.error('CREATE', error)
    process.exit(1)
  }
  user = created.user
  console.log('USER_CREATED', user.id)
} else {
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
    ban_duration: 'none',
    user_metadata: { first_name: firstName, last_name: lastName, phone, role: 'owner' },
  })
  if (error) {
    console.error('UPDATE_AUTH', error)
    process.exit(1)
  }
  console.log('USER_UPDATED', user.id)
}

const userId = user.id
await wipeUserData(userId)

const qr = buildOwnerQrToken(firstName, userId)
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
console.log('PROFILE_OWNER_OK')

const { data: sub, error: subErr } = await admin
  .from('subscriptions')
  .insert({
    owner_id: userId,
    plan: 'yearly',
    status: 'active',
    price: 49.99,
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
console.log('SUB_YEARLY_ACTIVE', sub.id)

const { error: invErr } = await admin.from('invoices').insert({
  owner_id: userId,
  amount: 49.99,
  date: today,
  status: 'paid',
  plan: 'yearly',
  stripe_invoice_id: `manual_owner_inv_${userId.slice(0, 8)}_${Date.now()}`,
})
if (invErr) {
  console.error('INVOICE', invErr)
  process.exit(1)
}
console.log('INVOICE_PAID')

const anon = createClient(url, anonKey, { auth: { persistSession: false } })
const login = await anon.auth.signInWithPassword({ email, password })
if (login.error) {
  console.error('LOGIN_FAIL', login.error)
  process.exit(1)
}
const [{ data: p }, { data: s }] = await Promise.all([
  anon.from('profiles').select('role, identity_verified').eq('id', userId).maybeSingle(),
  anon.from('subscriptions').select('plan, status, renewal_date').eq('owner_id', userId),
])
console.log('LOGIN_OK', p, s)
await anon.auth.signOut()

console.log('---')
console.log('LOGIN_URL https://www.securpats.fr/connexion')
console.log('EMAIL', email)
console.log('PASSWORD', password)
console.log('ROLE owner')
console.log('PLAN yearly ACTIVE until', renewal)
console.log('NOTE Pet-sitter VIP ne peut plus utiliser ce même email (1 email = 1 rôle).')
console.log('OK')
