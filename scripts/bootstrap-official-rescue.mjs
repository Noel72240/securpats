/**
 * Comptes secours officiels — connexion par IDENTIFIANT (pas d’email réel).
 * Identifiants : sdis / gendarmerie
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
  const bytes = randomBytes(10)
  let out = ''
  for (let i = 0; i < 10; i++) out += alphabet[bytes[i] % alphabet.length]
  return `${prefix}-${out}`
}

function technicalEmail(loginId) {
  return `pro.${loginId}@securpats.auth`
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

let validatedBy = null
if (adminEmail) {
  const { data: adm } = await admin.from('profiles').select('id').eq('email', adminEmail).maybeSingle()
  validatedBy = adm?.id ?? null
}

const accounts = [
  {
    loginId: 'sdis',
    orgName: 'SDIS — Secours SécurPats (officiel)',
    orgKind: 'sdis',
    orgCity: 'France',
    orgNotes: 'Organisation officielle SDIS — connexion par identifiant « sdis »',
    firstName: 'SDIS',
    lastName: 'Intervention',
    phone: '1800000000',
    jobTitle: 'Officier de secours animalier',
    passPrefix: 'Sdis72',
    legacyEmails: ['sdis@securpats.fr'],
  },
  {
    loginId: 'gendarmerie',
    orgName: 'Gendarmerie — Secours SécurPats (officiel)',
    orgKind: 'gendarmerie',
    orgCity: 'France',
    orgNotes: 'Organisation officielle Gendarmerie — connexion par identifiant « gendarmerie »',
    firstName: 'Gendarmerie',
    lastName: 'Brigade',
    phone: '1700000000',
    jobTitle: 'Référent animalier',
    passPrefix: 'Gend72',
    legacyEmails: ['gendarmerie@securpats.fr'],
  },
]

async function ensureOrg(acc) {
  const { data: existing } = await admin
    .from('pro_organizations')
    .select('id, name, kind')
    .eq('name', acc.orgName)
    .maybeSingle()

  const payload = {
    name: acc.orgName,
    kind: acc.orgKind,
    city: acc.orgCity,
    contact_email: adminEmail || 'contact@securpats.fr',
    notes: acc.orgNotes,
    validated_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  if (existing?.id) {
    const { error } = await admin.from('pro_organizations').update(payload).eq('id', existing.id)
    if (error) {
      if (acc.orgKind === 'gendarmerie' && /kind|check/i.test(error.message || '')) {
        const { error: e2 } = await admin
          .from('pro_organizations')
          .update({ ...payload, kind: 'autre' })
          .eq('id', existing.id)
        if (e2) throw e2
        return existing.id
      }
      throw error
    }
    return existing.id
  }

  const { data: org, error } = await admin.from('pro_organizations').insert(payload).select('id').single()
  if (error) {
    if (acc.orgKind === 'gendarmerie' && /kind|check/i.test(error.message || '')) {
      const { data: org2, error: e2 } = await admin
        .from('pro_organizations')
        .insert({ ...payload, kind: 'autre' })
        .select('id')
        .single()
      if (e2) throw e2
      return org2.id
    }
    throw error
  }
  return org.id
}

async function findUserByEmails(emails) {
  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const set = new Set(emails.map(e => e.toLowerCase()))
  return listed?.users?.find(u => set.has((u.email || '').toLowerCase())) || null
}

async function ensureUser(acc) {
  const password = genPass(acc.passPrefix)
  const email = technicalEmail(acc.loginId)
  const candidates = [email, ...acc.legacyEmails]

  let user = await findUserByEmails(candidates)

  if (!user) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        first_name: acc.firstName,
        last_name: acc.lastName,
        phone: acc.phone,
        role: 'pro_rescue',
        login_id: acc.loginId,
        pro_login_id: acc.loginId,
      },
    })
    if (error || !created.user) throw error || new Error('createUser failed')
    user = created.user
    console.log('USER_CREATED', acc.loginId, user.id)
  } else {
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      email,
      password,
      email_confirm: true,
      user_metadata: {
        first_name: acc.firstName,
        last_name: acc.lastName,
        phone: acc.phone,
        role: 'pro_rescue',
        login_id: acc.loginId,
        pro_login_id: acc.loginId,
      },
    })
    if (error) throw error
    console.log('USER_UPDATED', acc.loginId, user.id)
  }

  const { error: profileErr } = await admin.from('profiles').upsert({
    id: user.id,
    email,
    first_name: acc.firstName,
    last_name: acc.lastName,
    phone: acc.phone,
    role: 'pro_rescue',
    must_change_password: false,
  })
  if (profileErr) throw profileErr

  return { userId: user.id, password, email }
}

const results = []

for (const acc of accounts) {
  try {
    const orgId = await ensureOrg(acc)
    const { userId, password, email } = await ensureUser(acc)
    const now = new Date().toISOString()

    const proPayload = {
      user_id: userId,
      org_id: orgId,
      job_title: acc.jobTitle,
      permission_level: 'alert',
      validated_at: now,
      validated_by: validatedBy,
      mfa_required: true,
      updated_at: now,
      login_id: acc.loginId,
    }

    let { error: proErr } = await admin.from('pro_profiles').upsert(proPayload)
    if (proErr && /login_id/i.test(proErr.message || '')) {
      delete proPayload.login_id
      const retry = await admin.from('pro_profiles').upsert(proPayload)
      proErr = retry.error
      if (!proErr) console.log('PRO_OK_WITHOUT_LOGIN_ID_COLUMN', acc.loginId)
    }
    if (proErr) throw proErr

    results.push({
      org: acc.orgName,
      loginId: acc.loginId,
      password,
      technicalEmail: email,
      userId,
      orgId,
    })
    console.log('PRO_OK', acc.loginId)
  } catch (e) {
    console.error('FAIL', acc.loginId, e)
    process.exit(1)
  }
}

console.log('---')
console.log('LOGIN_URL https://www.securpats.fr/pro/connexion')
for (const r of results) {
  console.log('ACCOUNT', r.org)
  console.log('  IDENTIFIANT', r.loginId)
  console.log('  PASSWORD', r.password)
  console.log('  (email technique interne)', r.technicalEmail)
  console.log('  PERMISSION alert | MFA requis sur /pro/securite')
}
console.log('OK Connexion par identifiant — aucune boîte mail requise')
