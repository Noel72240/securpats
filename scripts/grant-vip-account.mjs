/**
 * Crée / met à jour le compte Pet-Sitter VIP unique :
 * hayerjohanna7@gmail.com / Hayer72 — abonnement VIP actif (comme payé).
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

const env = { ...loadEnv('.env'), ...loadEnv('.env.local') }
const url = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing Supabase credentials')
  process.exit(1)
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const email = 'hayerjohanna7@gmail.com'
const password = 'Hayer72'
const firstName = 'Johanna'
const lastName = 'Hayer'
const phone = '0600000000'
const VIP_PRICE = 9.9

function addMonths(isoDate, months) {
  const d = new Date(isoDate)
  d.setMonth(d.getMonth() + months)
  return d.toISOString().slice(0, 10)
}

const today = new Date().toISOString().slice(0, 10)
const renewal = addMonths(today, 12)

// 1) Auth user
const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
let user = listed?.users?.find(u => (u.email || '').toLowerCase() === email) || null

if (!user) {
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'petsitter',
    },
  })
  if (error || !created.user) {
    console.error('CREATE_USER', error)
    process.exit(1)
  }
  user = created.user
  console.log('USER_CREATED', user.id)
} else {
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'petsitter',
    },
  })
  if (error) {
    console.error('UPDATE_USER', error)
    process.exit(1)
  }
  console.log('USER_UPDATED', user.id)
}

const userId = user.id

// 2) Profile petsitter
const { error: profileErr } = await admin.from('profiles').upsert({
  id: userId,
  email,
  first_name: firstName,
  last_name: lastName,
  phone,
  role: 'petsitter',
  must_change_password: false,
  identity_verified: true,
  identity_verified_at: new Date().toISOString(),
})
if (profileErr) {
  console.error('PROFILE', profileErr)
  process.exit(1)
}
console.log('PROFILE_OK')

// 3) Petsitter profile vérifié (docs placeholder pour passer les gates)
const { data: existingPs } = await admin
  .from('petsitter_profiles')
  .select('id')
  .eq('user_id', userId)
  .maybeSingle()

const psPayload = {
  user_id: userId,
  bio: 'Compte VIP SécurPats — accès complet activé manuellement.',
  phone,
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

if (existingPs?.id) {
  const { error } = await admin.from('petsitter_profiles').update(psPayload).eq('id', existingPs.id)
  if (error) {
    console.error('PS_UPDATE', error)
    process.exit(1)
  }
} else {
  const { error } = await admin.from('petsitter_profiles').insert(psPayload)
  if (error) {
    console.error('PS_INSERT', error)
    process.exit(1)
  }
}
console.log('PETSITTER_PROFILE_OK')

// 4) Désactiver les autres VIP actifs (ce compte doit être le seul)
const { data: otherVip } = await admin
  .from('subscriptions')
  .select('id, owner_id, status, stripe_subscription_id')
  .eq('plan', 'petsitter_vip')
  .eq('status', 'active')
  .neq('owner_id', userId)

if (otherVip?.length) {
  const ids = otherVip.map(s => s.id)
  const { error } = await admin
    .from('subscriptions')
    .update({ status: 'cancelled', auto_renew: false })
    .in('id', ids)
  if (error) console.error('CANCEL_OTHER_VIP', error)
  else console.log('OTHER_VIP_CANCELLED', ids.length, ids)
} else {
  console.log('OTHER_VIP_NONE')
}

// 5) Abonnement VIP actif pour Johanna
const { data: existingSub } = await admin
  .from('subscriptions')
  .select('id')
  .eq('owner_id', userId)
  .eq('plan', 'petsitter_vip')
  .maybeSingle()

if (existingSub?.id) {
  const { error } = await admin
    .from('subscriptions')
    .update({
      status: 'active',
      price: VIP_PRICE,
      start_date: today,
      renewal_date: renewal,
      auto_renew: true,
      stripe_customer_id: 'manual_vip_grant',
      stripe_subscription_id: `manual_vip_${userId.slice(0, 8)}`,
    })
    .eq('id', existingSub.id)
  if (error) {
    console.error('SUB_UPDATE', error)
    process.exit(1)
  }
  console.log('SUB_UPDATED', existingSub.id)
} else {
  const { data: sub, error } = await admin
    .from('subscriptions')
    .insert({
      owner_id: userId,
      plan: 'petsitter_vip',
      status: 'active',
      price: VIP_PRICE,
      start_date: today,
      renewal_date: renewal,
      auto_renew: true,
      stripe_customer_id: 'manual_vip_grant',
      stripe_subscription_id: `manual_vip_${userId.slice(0, 8)}`,
    })
    .select('id')
    .single()
  if (error) {
    console.error('SUB_INSERT', error)
    process.exit(1)
  }
  console.log('SUB_CREATED', sub.id)
}

// 6) Facture payée (filet pour isPetsitterVipActive)
const { data: paidInv } = await admin
  .from('invoices')
  .select('id')
  .eq('owner_id', userId)
  .eq('plan', 'petsitter_vip')
  .eq('status', 'paid')
  .limit(1)
  .maybeSingle()

if (!paidInv?.id) {
  const { error } = await admin.from('invoices').insert({
    owner_id: userId,
    amount: VIP_PRICE,
    date: today,
    status: 'paid',
    plan: 'petsitter_vip',
    stripe_invoice_id: `manual_vip_inv_${userId.slice(0, 8)}`,
  })
  if (error) {
    console.error('INVOICE', error)
    process.exit(1)
  }
  console.log('INVOICE_CREATED')
} else {
  console.log('INVOICE_EXISTS', paidInv.id)
}

console.log('---')
console.log('LOGIN_URL https://www.securpats.fr/pet-sitter/connexion')
console.log('EMAIL', email)
console.log('PASSWORD', password)
console.log('ROLE petsitter')
console.log('PLAN petsitter_vip ACTIVE until', renewal)
console.log('OK Compte VIP fonctionnel (vérifié + abonnement payé simulé)')

// ─── Compte propriétaire payé (même personne, email Gmail +alias) ───
// Un seul rôle par compte auth → alias qui arrive dans la même boîte.
const ownerEmail = 'hayerjohanna7+proprietaire@gmail.com'
const OWNER_PRICE = 49.99
const ownerRenewal = addMonths(today, 12)

function buildOwnerQrToken(fn, id) {
  const slug =
    String(fn || '')
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'proprietaire'
  return `famille-${slug}-${id.replace(/-/g, '').slice(0, 8)}`
}

const { data: listed2 } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
let ownerUser = listed2?.users?.find(u => (u.email || '').toLowerCase() === ownerEmail) || null

if (!ownerUser) {
  const { data: created, error } = await admin.auth.admin.createUser({
    email: ownerEmail,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'owner',
    },
  })
  if (error || !created.user) {
    console.error('OWNER_CREATE_USER', error)
    process.exit(1)
  }
  ownerUser = created.user
  console.log('OWNER_USER_CREATED', ownerUser.id)
} else {
  const { error } = await admin.auth.admin.updateUserById(ownerUser.id, {
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'owner',
    },
  })
  if (error) {
    console.error('OWNER_UPDATE_USER', error)
    process.exit(1)
  }
  console.log('OWNER_USER_UPDATED', ownerUser.id)
}

const ownerId = ownerUser.id
const ownerQr = buildOwnerQrToken(firstName, ownerId)

const { error: ownerProfileErr } = await admin.from('profiles').upsert({
  id: ownerId,
  email: ownerEmail,
  first_name: firstName,
  last_name: lastName,
  phone,
  role: 'owner',
  must_change_password: false,
  identity_verified: true,
  identity_verified_at: new Date().toISOString(),
  id_document_path: 'manual/vip-grant/id-document.pdf',
  proof_of_address_path: 'manual/vip-grant/proof-of-address.pdf',
  qr_token: ownerQr,
  address: 'France',
})
if (ownerProfileErr) {
  console.error('OWNER_PROFILE', ownerProfileErr)
  process.exit(1)
}
console.log('OWNER_PROFILE_OK')

const { data: existingOwnerSub } = await admin
  .from('subscriptions')
  .select('id')
  .eq('owner_id', ownerId)
  .in('plan', ['monthly', 'yearly'])
  .maybeSingle()

if (existingOwnerSub?.id) {
  const { error } = await admin
    .from('subscriptions')
    .update({
      plan: 'yearly',
      status: 'active',
      price: OWNER_PRICE,
      start_date: today,
      renewal_date: ownerRenewal,
      auto_renew: true,
      stripe_customer_id: 'manual_owner_grant',
      stripe_subscription_id: `manual_owner_${ownerId.slice(0, 8)}`,
    })
    .eq('id', existingOwnerSub.id)
  if (error) {
    console.error('OWNER_SUB_UPDATE', error)
    process.exit(1)
  }
  console.log('OWNER_SUB_UPDATED', existingOwnerSub.id)
} else {
  const { data: sub, error } = await admin
    .from('subscriptions')
    .insert({
      owner_id: ownerId,
      plan: 'yearly',
      status: 'active',
      price: OWNER_PRICE,
      start_date: today,
      renewal_date: ownerRenewal,
      auto_renew: true,
      stripe_customer_id: 'manual_owner_grant',
      stripe_subscription_id: `manual_owner_${ownerId.slice(0, 8)}`,
    })
    .select('id')
    .single()
  if (error) {
    console.error('OWNER_SUB_INSERT', error)
    process.exit(1)
  }
  console.log('OWNER_SUB_CREATED', sub.id)
}

const { data: paidOwnerInv } = await admin
  .from('invoices')
  .select('id')
  .eq('owner_id', ownerId)
  .in('plan', ['monthly', 'yearly'])
  .eq('status', 'paid')
  .limit(1)
  .maybeSingle()

if (!paidOwnerInv?.id) {
  const { error } = await admin.from('invoices').insert({
    owner_id: ownerId,
    amount: OWNER_PRICE,
    date: today,
    status: 'paid',
    plan: 'yearly',
    stripe_invoice_id: `manual_owner_inv_${ownerId.slice(0, 8)}`,
  })
  if (error) {
    console.error('OWNER_INVOICE', error)
    process.exit(1)
  }
  console.log('OWNER_INVOICE_CREATED')
} else {
  console.log('OWNER_INVOICE_EXISTS', paidOwnerInv.id)
}

console.log('---')
console.log('OWNER_LOGIN_URL https://www.securpats.fr/connexion')
console.log('OWNER_EMAIL', ownerEmail)
console.log('OWNER_PASSWORD', password)
console.log('OWNER_ROLE owner')
console.log('OWNER_PLAN yearly ACTIVE until', ownerRenewal)
console.log('OK Compte propriétaire fonctionnel (vérifié + abonnement annuel payé simulé)')
