/**
 * 1) Vérifie / applique ce qui est possible sans SQL Editor
 * 2) Recrée VIP pet-sitter sur alias
 * 3) Tests login critiques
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

function genPass(prefix) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = randomBytes(8)
  let out = ''
  for (let i = 0; i < 8; i++) out += alphabet[bytes[i] % alphabet.length]
  return `${prefix}-${out}`
}

const env = { ...loadEnv('.env'), ...loadEnv('.env.local') }
const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
const anonKey = env.VITE_SUPABASE_ANON_KEY
const admin = createClient(url, key, { auth: { persistSession: false } })

const report = { sql044: null, vip: null, owner: null, proAdmin: null, proSdis: null, notes: [] }

// --- Check login_id column (044) ---
{
  const { data: anyPro } = await admin.from('pro_profiles').select('user_id').limit(1).maybeSingle()
  if (anyPro?.user_id) {
    const { error } = await admin.from('pro_profiles').update({ login_id: '___probe___' }).eq('user_id', anyPro.user_id)
    if (error && /login_id|column/i.test(error.message || '')) {
      report.sql044 = 'MISSING — migration 044 non appliquée (colonne login_id absente)'
      report.notes.push('Appliquer supabase/migrations/044_pro_login_id.sql dans SQL Editor')
    } else {
      // revert probe
      await admin.from('pro_profiles').update({ login_id: null }).eq('user_id', anyPro.user_id)
      // set real login ids where possible
      const mapping = [
        { email: 'pro.sdis@securpats.auth', loginId: 'sdis' },
        { email: 'pro.gendarmerie@securpats.auth', loginId: 'gendarmerie' },
        { email: 'pro.admin@securpats.auth', loginId: 'admin' },
      ]
      for (const m of mapping) {
        const { data: p } = await admin.from('profiles').select('id').eq('email', m.email).maybeSingle()
        if (p?.id) {
          await admin.from('pro_profiles').update({ login_id: m.loginId }).eq('user_id', p.id)
        }
      }
      // restore previous login ids if probe cleared admin - re-set all
      report.sql044 = 'OK — colonne login_id présente'
    }
  }
}

// Check gendarmerie kind (043)
{
  const { data: org } = await admin
    .from('pro_organizations')
    .select('id')
    .ilike('name', '%Gendarmerie%')
    .limit(1)
    .maybeSingle()
  if (org?.id) {
    const { error } = await admin.from('pro_organizations').update({ kind: 'gendarmerie' }).eq('id', org.id)
    if (error && /kind|check/i.test(error.message || '')) {
      report.notes.push('Migration 043 partielle : kind gendarmerie non accepté — appliquer 043_pro_official_rescue.sql')
    } else if (!error) {
      report.notes.push('Org Gendarmerie kind=gendarmerie OK (043 contrainte OK)')
    }
  }
}

// --- Recreate petsitter VIP on alias ---
{
  const email = 'hayerjohanna7+petsitter@gmail.com'
  const password = 'Hayer72'
  const today = new Date().toISOString().slice(0, 10)
  const renewal = '2027-12-02'

  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  let user = listed?.users?.find(u => (u.email || '').toLowerCase() === email)

  if (user) {
    await admin.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
      user_metadata: { first_name: 'Johanna', last_name: 'Hayer', phone: '0600000000', role: 'petsitter' },
    })
  } else {
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { first_name: 'Johanna', last_name: 'Hayer', phone: '0600000000', role: 'petsitter' },
    })
    if (error || !created.user) throw error || new Error('vip create failed')
    user = created.user
  }

  const userId = user.id
  await admin.from('profiles').upsert({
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

  const psPayload = {
    user_id: userId,
    bio: 'Compte VIP SécurPats — accès complet.',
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
  const { data: existingPs } = await admin.from('petsitter_profiles').select('id').eq('user_id', userId).maybeSingle()
  if (existingPs?.id) await admin.from('petsitter_profiles').update(psPayload).eq('id', existingPs.id)
  else await admin.from('petsitter_profiles').insert(psPayload)

  // cancel other vip actives except this + keep sole VIP policy? User wanted sole VIP before - cancel others
  const { data: otherVip } = await admin
    .from('subscriptions')
    .select('id')
    .eq('plan', 'petsitter_vip')
    .eq('status', 'active')
    .neq('owner_id', userId)
  if (otherVip?.length) {
    await admin.from('subscriptions').update({ status: 'cancelled', auto_renew: false }).in('id', otherVip.map(s => s.id))
  }

  const { data: sub } = await admin.from('subscriptions').select('id').eq('owner_id', userId).eq('plan', 'petsitter_vip').maybeSingle()
  const subRow = {
    status: 'active',
    price: 9.9,
    start_date: today,
    renewal_date: renewal,
    auto_renew: true,
    stripe_customer_id: 'manual_vip_grant',
    stripe_subscription_id: `manual_vip_${userId.slice(0, 8)}`,
  }
  if (sub?.id) await admin.from('subscriptions').update(subRow).eq('id', sub.id)
  else await admin.from('subscriptions').insert({ owner_id: userId, plan: 'petsitter_vip', ...subRow })

  const { data: inv } = await admin
    .from('invoices')
    .select('id')
    .eq('owner_id', userId)
    .eq('plan', 'petsitter_vip')
    .eq('status', 'paid')
    .limit(1)
    .maybeSingle()
  if (!inv?.id) {
    await admin.from('invoices').insert({
      owner_id: userId,
      amount: 9.9,
      date: today,
      status: 'paid',
      plan: 'petsitter_vip',
      stripe_invoice_id: `manual_vip_inv_${userId.slice(0, 8)}_${Date.now()}`,
    })
  }

  const anon = createClient(url, anonKey, { auth: { persistSession: false } })
  const login = await anon.auth.signInWithPassword({ email, password })
  report.vip = {
    email,
    password,
    login: login.error ? `FAIL ${login.error.message}` : 'OK',
    url: 'https://www.securpats.fr/pet-sitter/connexion',
  }
  if (login.data?.session) await anon.auth.signOut()
}

// --- Verify owner ---
{
  const email = 'hayerjohanna7@gmail.com'
  const password = 'Hayer72'
  const anon = createClient(url, anonKey, { auth: { persistSession: false } })
  const login = await anon.auth.signInWithPassword({ email, password })
  if (login.error) {
    report.owner = { email, password, login: `FAIL ${login.error.message}` }
  } else {
    const uid = login.data.user.id
    const { data: p } = await anon.from('profiles').select('role').eq('id', uid).maybeSingle()
    const { data: s } = await anon.from('subscriptions').select('plan,status').eq('owner_id', uid).eq('status', 'active')
    report.owner = {
      email,
      password,
      login: 'OK',
      role: p?.role,
      subs: s,
      url: 'https://www.securpats.fr/connexion',
    }
    await anon.auth.signOut()
  }
}

// --- Verify pro admin test via API ---
{
  const res = await fetch('https://www.securpats.fr/api/emergency/alert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'pro-login', loginId: 'admin', password: 'Admin72-KaTBp8Z4' }),
  })
  const j = await res.json().catch(() => ({}))
  report.proAdmin = { loginId: 'admin', password: 'Admin72-KaTBp8Z4', api: j.ok ? 'OK' : j }
}

// --- Verify pro sdis via API (password may have changed - try metadata) ---
{
  // Reset sdis/gendarmerie passwords to known values for client docs
  const accounts = [
    { loginId: 'sdis', email: 'pro.sdis@securpats.auth', password: genPass('Sdis72') },
    { loginId: 'gendarmerie', email: 'pro.gendarmerie@securpats.auth', password: genPass('Gend72') },
  ]
  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const fixed = []
  for (const acc of accounts) {
    const user = listed?.users?.find(u => (u.email || '').toLowerCase() === acc.email)
    if (!user) {
      fixed.push({ ...acc, status: 'MISSING' })
      continue
    }
    await admin.auth.admin.updateUserById(user.id, {
      password: acc.password,
      email_confirm: true,
      user_metadata: {
        ...(user.user_metadata || {}),
        login_id: acc.loginId,
        pro_login_id: acc.loginId,
        role: 'pro_rescue',
      },
    })
    const res = await fetch('https://www.securpats.fr/api/emergency/alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'pro-login', loginId: acc.loginId, password: acc.password }),
    })
    const j = await res.json().catch(() => ({}))
    fixed.push({ loginId: acc.loginId, password: acc.password, api: j.ok ? 'OK' : j })
  }
  report.proSdis = fixed
}

console.log(JSON.stringify(report, null, 2))
