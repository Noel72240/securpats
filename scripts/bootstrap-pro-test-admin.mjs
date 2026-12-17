/**
 * Compte pro TEST — identifiant: admin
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
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = randomBytes(8)
  let out = ''
  for (let i = 0; i < 8; i++) out += alphabet[bytes[i] % alphabet.length]
  return `Admin72-${out}`
}

const env = { ...loadEnv('.env'), ...loadEnv('.env.local') }
const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
const adminEmail = (env.ADMIN_EMAIL || env.VITE_ADMIN_EMAIL || '').toLowerCase()
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

const loginId = 'admin'
const email = `pro.${loginId}@securpats.auth`
const password = genPass()
const firstName = 'Admin'
const lastName = 'TestPro'
const phone = '0600000001'

let validatedBy = null
if (adminEmail) {
  const { data: adm } = await admin.from('profiles').select('id').eq('email', adminEmail).maybeSingle()
  validatedBy = adm?.id ?? null
}

const orgName = 'Organisation Test Pro (interne)'
let orgId
{
  const { data: existing } = await admin.from('pro_organizations').select('id').eq('name', orgName).maybeSingle()
  if (existing?.id) {
    orgId = existing.id
    await admin
      .from('pro_organizations')
      .update({ validated_at: new Date().toISOString(), kind: 'partenaire', updated_at: new Date().toISOString() })
      .eq('id', orgId)
  } else {
    const { data: org, error } = await admin
      .from('pro_organizations')
      .insert({
        name: orgName,
        kind: 'partenaire',
        city: 'Test',
        contact_email: adminEmail || 'contact@securpats.fr',
        notes: 'Org interne pour tests espace pro',
        validated_at: new Date().toISOString(),
      })
      .select('id')
      .single()
    if (error) {
      console.error('ORG', error)
      process.exit(1)
    }
    orgId = org.id
  }
  console.log('ORG', orgId)
}

const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
let user =
  listed?.users?.find(u => (u.email || '').toLowerCase() === email) ||
  listed?.users?.find(u => String(u.user_metadata?.login_id || '').toLowerCase() === loginId) ||
  null

if (!user) {
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'pro_rescue',
      login_id: loginId,
      pro_login_id: loginId,
    },
  })
  if (error || !created.user) {
    console.error('CREATE', error)
    process.exit(1)
  }
  user = created.user
  console.log('USER_CREATED', user.id)
} else {
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'pro_rescue',
      login_id: loginId,
      pro_login_id: loginId,
    },
  })
  if (error) {
    console.error('UPDATE', error)
    process.exit(1)
  }
  console.log('USER_UPDATED', user.id)
}

const now = new Date().toISOString()
const { error: profileErr } = await admin.from('profiles').upsert({
  id: user.id,
  email,
  first_name: firstName,
  last_name: lastName,
  phone,
  role: 'pro_rescue',
  must_change_password: false,
})
if (profileErr) {
  console.error('PROFILE', profileErr)
  process.exit(1)
}

const proPayload = {
  user_id: user.id,
  org_id: orgId,
  job_title: 'Compte test pro',
  permission_level: 'alert',
  validated_at: now,
  validated_by: validatedBy,
  mfa_required: false,
  updated_at: now,
  login_id: loginId,
}

let { error: proErr } = await admin.from('pro_profiles').upsert(proPayload)
if (proErr && /login_id/i.test(proErr.message || '')) {
  delete proPayload.login_id
  const retry = await admin.from('pro_profiles').upsert(proPayload)
  proErr = retry.error
}
if (proErr) {
  console.error('PRO', proErr)
  process.exit(1)
}

// Test login API path via technical email
const anon = createClient(url, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
const login = await anon.auth.signInWithPassword({ email, password })
if (login.error) {
  console.error('LOGIN_FAIL', login.error)
  process.exit(1)
}
console.log('LOGIN_OK')
await anon.auth.signOut()

console.log('---')
console.log('LOGIN_URL https://www.securpats.fr/pro/connexion')
console.log('IDENTIFIANT', loginId)
console.log('PASSWORD', password)
console.log('PERMISSION alert')
console.log('MFA_REQUIRED false (compte test)')
console.log('OK')
