/**
 * Applique la migration 057 via supabase CLI db query (si droits OK),
 * sinon indique l'échec clairement.
 */
import { spawnSync } from 'child_process'
import { readFileSync, existsSync } from 'fs'
import { createClient } from '@supabase/supabase-js'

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
const ref = url.match(/https:\/\/([^.]+)\.supabase/)?.[1]
const sqlFile = 'supabase/migrations/057_admin_roles_audit_comms.sql'

console.log('project', ref)
console.log('sql', sqlFile)

const r = spawnSync(
  'npx',
  ['supabase', 'db', 'query', `--remote=${ref}`, '--yes', '-f', sqlFile],
  { encoding: 'utf8', shell: true, env: { ...process.env, SUPABASE_YES: '1' } },
)
console.log(r.stdout || '')
if (r.stderr) console.error(r.stderr)
if (r.status !== 0) {
  console.error('CLI apply failed with status', r.status)
}

const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { error: colErr } = await admin
  .from('profiles')
  .select('communication_channels, communication_notes, last_sign_in_at')
  .limit(1)
const { error: auditErr } = await admin.from('admin_audit_logs').select('id').limit(1)

if (!colErr && !auditErr) {
  console.log('VERIFY_OK: migration 057 applied')
  // role fix + last_sign_in sync
  const { data: partners } = await admin.from('animal_partners').select('user_id').not('user_id', 'is', null)
  let fixed = 0
  for (const p of partners || []) {
    const { data: profile } = await admin.from('profiles').select('id, role').eq('id', p.user_id).maybeSingle()
    if (profile && profile.role !== 'partner') {
      const { error } = await admin.from('profiles').update({ role: 'partner' }).eq('id', profile.id)
      if (!error) fixed += 1
    }
  }
  console.log('roles_fixed', fixed)
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 })
  let synced = 0
  for (const u of list?.users || []) {
    if (!u.last_sign_in_at) continue
    const { error } = await admin.from('profiles').update({ last_sign_in_at: u.last_sign_in_at }).eq('id', u.id)
    if (!error) synced += 1
  }
  console.log('last_sign_in_synced', synced)
  process.exit(0)
}

console.log('VERIFY_FAIL')
console.log('profiles cols:', colErr?.message || 'ok')
console.log('audit table:', auditErr?.message || 'ok')
process.exit(2)
