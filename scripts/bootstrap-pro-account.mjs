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
  const bytes = randomBytes(12)
  let out = ''
  for (let i = 0; i < 12; i++) out += alphabet[bytes[i] % alphabet.length]
  return out
}

const env = { ...loadEnv('.env'), ...loadEnv('.env.local') }
const url = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
const adminEmail = (env.ADMIN_EMAIL || env.VITE_ADMIN_EMAIL || '').toLowerCase()

if (!url || !key) {
  console.error('Missing Supabase credentials')
  process.exit(1)
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const orgName = 'Partenaire SécurPats (demo)'
const proEmail = 'pro.demo@securpats.fr'
const firstName = 'Alex'
const lastName = 'Intervention'
const phone = '0612345678'

const { data: existingOrgs } = await admin
  .from('pro_organizations')
  .select('id, name')
  .ilike('name', '%SécurPats%')
  .limit(1)

let orgId = existingOrgs?.[0]?.id
if (!orgId) {
  const { data: org, error: orgErr } = await admin
    .from('pro_organizations')
    .insert({
      name: orgName,
      kind: 'partenaire',
      city: 'Le Mans',
      contact_email: adminEmail || 'contact@securpats.fr',
      notes: 'Organisation de démo créée automatiquement',
      validated_at: new Date().toISOString(),
    })
    .select('id, name')
    .single()
  if (orgErr) {
    console.error('ORG_ERR', orgErr)
    process.exit(1)
  }
  orgId = org.id
  console.log('ORG_CREATED', org.name, org.id)
} else {
  console.log('ORG_EXISTS', existingOrgs[0].name, orgId)
}

const { data: existingProfile } = await admin
  .from('profiles')
  .select('id, email, role')
  .eq('email', proEmail)
  .maybeSingle()

let userId = existingProfile?.id
const password = genPass()

if (!userId) {
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: proEmail,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'pro_rescue',
    },
  })
  if (createErr || !created.user) {
    console.error('USER_ERR', createErr)
    process.exit(1)
  }
  userId = created.user.id
  console.log('USER_CREATED', userId)
} else {
  const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'pro_rescue',
    },
  })
  if (updErr) {
    console.error('USER_UPD_ERR', updErr)
    process.exit(1)
  }
  console.log('USER_UPDATED', userId)
}

const now = new Date().toISOString()
const { error: profileErr } = await admin.from('profiles').upsert({
  id: userId,
  email: proEmail,
  first_name: firstName,
  last_name: lastName,
  phone,
  role: 'pro_rescue',
  must_change_password: true,
})
if (profileErr) {
  console.error('PROFILE_ERR', profileErr)
  process.exit(1)
}

let validatedBy = null
if (adminEmail) {
  const { data: adm } = await admin.from('profiles').select('id').eq('email', adminEmail).maybeSingle()
  validatedBy = adm?.id ?? null
}

const { error: proErr } = await admin.from('pro_profiles').upsert({
  user_id: userId,
  org_id: orgId,
  job_title: 'Intervenant terrain',
  permission_level: 'alert',
  validated_at: now,
  validated_by: validatedBy,
  mfa_required: true,
  updated_at: now,
})
if (proErr) {
  console.error('PRO_ERR', proErr)
  process.exit(1)
}

console.log('---')
console.log('LOGIN_URL https://www.securpats.fr/pro/connexion')
console.log('EMAIL', proEmail)
console.log('TEMP_PASSWORD', password)
console.log('ORG_ID', orgId)
console.log('USER_ID', userId)
console.log('PERMISSION alert')
console.log('NOTE Activez le 2FA sur /pro/securite après connexion')
