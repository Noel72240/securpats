/**
 * Répare / réactive le compte VIP Johanna + vérifie login + données sous RLS.
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'fs'
import { randomBytes } from 'crypto'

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

function genPass() {
  // Keep requested password unless FORCE_NEW_PASS=1
  if (process.env.FORCE_NEW_PASS !== '1') return 'Hayer72'
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = randomBytes(10)
  let out = ''
  for (let i = 0; i < 10; i++) out += alphabet[bytes[i] % alphabet.length]
  return `Hayer72-${out}`
}

const env = { ...loadEnv('.env'), ...loadEnv('.env.local') }
const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const service = env.SUPABASE_SERVICE_ROLE_KEY
const anon = env.VITE_SUPABASE_ANON_KEY
const admin = createClient(url, service, { auth: { persistSession: false } })

const email = 'hayerjohanna7@gmail.com'
const password = genPass()
const today = new Date().toISOString().slice(0, 10)
const renewal = '2027-12-02'

const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
let user = listed?.users?.find(u => (u.email || '').toLowerCase() === email)
if (!user) {
  console.error('USER_MISSING')
  process.exit(1)
}

const userId = user.id

// Reset auth
{
  const { error } = await admin.auth.admin.updateUserById(userId, {
    password,
    email_confirm: true,
    ban_duration: 'none',
    user_metadata: {
      first_name: 'Johanna',
      last_name: 'Hayer',
      phone: '0600000000',
      role: 'petsitter',
    },
  })
  if (error) {
    console.error('AUTH_UPDATE', error)
    process.exit(1)
  }
  console.log('AUTH_OK')
}

// Profile
{
  const { error } = await admin.from('profiles').upsert({
    id: userId,
    email,
    first_name: 'Johanna',
    last_name: 'Hayer',
    phone: '0600000000',
    role: 'petsitter',
    must_change_password: false,
    identity_verified: true,
    identity_verified_at: new Date().toISOString(),
  })
  if (error) {
    console.error('PROFILE', error)
    process.exit(1)
  }
  console.log('PROFILE_OK')
}

// Petsitter profile
{
  const payload = {
    user_id: userId,
    bio: 'Compte VIP SécurPats — accès complet activé manuellement.',
    phone: '0600000000',
    email,
    address: 'France',
    id_document_path: 'manual/vip-grant/id-document.pdf',
    proof_of_address_path: 'manual/vip-grant/proof-of-address.pdf',
    available_days: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
    available_hours: '9h-20h',
    service_area: 'France',
    department_code: '72',
    verified: true,
    id_consent_at: new Date().toISOString(),
    id_consent_version: 'manual-vip',
    has_acaced: true,
  }
  const { data: existing } = await admin.from('petsitter_profiles').select('id').eq('user_id', userId).maybeSingle()
  const { error } = existing?.id
    ? await admin.from('petsitter_profiles').update(payload).eq('id', existing.id)
    : await admin.from('petsitter_profiles').insert(payload)
  if (error) {
    console.error('PS', error)
    process.exit(1)
  }
  console.log('PETSITTER_OK')
}

// VIP subscription
{
  const { data: sub } = await admin
    .from('subscriptions')
    .select('id')
    .eq('owner_id', userId)
    .eq('plan', 'petsitter_vip')
    .maybeSingle()

  const row = {
    status: 'active',
    price: 9.9,
    start_date: today,
    renewal_date: renewal,
    auto_renew: true,
    stripe_customer_id: 'manual_vip_grant',
    stripe_subscription_id: `manual_vip_${userId.slice(0, 8)}`,
  }

  if (sub?.id) {
    const { error } = await admin.from('subscriptions').update(row).eq('id', sub.id)
    if (error) {
      console.error('SUB', error)
      process.exit(1)
    }
    console.log('SUB_UPDATED', sub.id)
  } else {
    const { data, error } = await admin
      .from('subscriptions')
      .insert({ owner_id: userId, plan: 'petsitter_vip', ...row })
      .select('id')
      .single()
    if (error) {
      console.error('SUB', error)
      process.exit(1)
    }
    console.log('SUB_CREATED', data.id)
  }
}

// Paid invoice
{
  const { data: inv } = await admin
    .from('invoices')
    .select('id')
    .eq('owner_id', userId)
    .eq('plan', 'petsitter_vip')
    .eq('status', 'paid')
    .limit(1)
    .maybeSingle()
  if (!inv?.id) {
    const { error } = await admin.from('invoices').insert({
      owner_id: userId,
      amount: 9.9,
      date: today,
      status: 'paid',
      plan: 'petsitter_vip',
      stripe_invoice_id: `manual_vip_inv_${userId.slice(0, 8)}`,
    })
    if (error) {
      console.error('INV', error)
      process.exit(1)
    }
    console.log('INVOICE_CREATED')
  } else {
    console.log('INVOICE_OK', inv.id)
  }
}

// Login + RLS read as user
const userClient = createClient(url, anon, { auth: { persistSession: false } })
const login = await userClient.auth.signInWithPassword({ email, password })
if (login.error || !login.data.session) {
  console.error('LOGIN_FAIL', login.error)
  process.exit(1)
}
console.log('LOGIN_OK')

const uid = login.data.user.id
const [{ data: profile, error: pErr }, { data: ps, error: psErr }, { data: subs, error: sErr }, { data: invs, error: iErr }] =
  await Promise.all([
    userClient.from('profiles').select('id, role, email, identity_verified').eq('id', uid).maybeSingle(),
    userClient.from('petsitter_profiles').select('id, verified, id_document_path, proof_of_address_path').eq('user_id', uid).maybeSingle(),
    userClient.from('subscriptions').select('plan, status').eq('owner_id', uid),
    userClient.from('invoices').select('plan, status').eq('owner_id', uid),
  ])

console.log('RLS_PROFILE', pErr?.message || profile)
console.log('RLS_PETSITTER', psErr?.message || ps)
console.log('RLS_SUBS', sErr?.message || subs)
console.log('RLS_INVOICES', iErr?.message || invs)

await userClient.auth.signOut()

console.log('---')
console.log('LOGIN_URL https://www.securpats.fr/pet-sitter/connexion')
console.log('EMAIL', email)
console.log('PASSWORD', password)
console.log('OK Compte VIP réparé et testé')
