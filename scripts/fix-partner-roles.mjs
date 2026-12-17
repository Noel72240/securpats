/**
 * Corrige profiles.role = partner pour les comptes liés à animal_partners.
 * Usage: node scripts/fix-partner-roles.mjs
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

const { data: partners, error } = await admin
  .from('animal_partners')
  .select('id, user_id, company_name, contact_email')
  .not('user_id', 'is', null)

if (error) {
  console.error(error.message)
  process.exit(1)
}

let fixed = 0
for (const p of partners || []) {
  const { data: profile } = await admin.from('profiles').select('id, role, email').eq('id', p.user_id).maybeSingle()
  if (!profile) continue
  if (profile.role === 'partner') continue
  const { error: uErr } = await admin.from('profiles').update({ role: 'partner' }).eq('id', profile.id)
  if (uErr) {
    console.error('Fail', profile.email, uErr.message)
    continue
  }
  fixed += 1
  console.log('Fixed', profile.email, profile.role, '→ partner', `(${p.company_name})`)
}
console.log(`Done. Fixed ${fixed} profile(s).`)
