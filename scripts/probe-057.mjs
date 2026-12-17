/**
 * Vérifie / complète ce qui est possible pour la migration 057 sans SQL Editor.
 * Usage: node scripts/probe-057.mjs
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
const admin = createClient(env.VITE_SUPABASE_URL.replace(/\/$/, ''), env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

let fixed = 0
const { data: partners } = await admin
  .from('animal_partners')
  .select('user_id, company_name')
  .not('user_id', 'is', null)

for (const p of partners || []) {
  const { data: profile } = await admin.from('profiles').select('id, role, email').eq('id', p.user_id).maybeSingle()
  if (!profile || profile.role === 'partner') continue
  const { error } = await admin.from('profiles').update({ role: 'partner' }).eq('id', profile.id)
  if (!error) {
    fixed += 1
    console.log('role→partner', profile.email, p.company_name)
  }
}
console.log('roles_fixed', fixed)

const { error: colErr } = await admin
  .from('profiles')
  .select('communication_channels, communication_notes, last_sign_in_at')
  .limit(1)
console.log('profiles_new_cols', colErr ? colErr.message : 'ok')

const { error: auditErr } = await admin.from('admin_audit_logs').select('id').limit(1)
console.log('admin_audit_logs', auditErr ? auditErr.message : 'ok')

if (colErr || auditErr) {
  console.log('ACTION_REQUIRED: apply docs/A_APPLIQUER_SQL_057_admin_roles_audit_comms.sql in Supabase SQL Editor (backup first)')
  process.exitCode = 2
} else {
  // Sync last_sign_in from Auth when column exists
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 })
  let synced = 0
  for (const u of list?.users || []) {
    if (!u.last_sign_in_at) continue
    const { error } = await admin
      .from('profiles')
      .update({ last_sign_in_at: u.last_sign_in_at })
      .eq('id', u.id)
    if (!error) synced += 1
  }
  console.log('last_sign_in_synced', synced)
}
