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

for (const table of [
  'owner_protection_plans',
  'pet_death_dispositions',
  'owner_support_requests',
  'orientation_directory',
  'owner_orientations',
  'admin_case_notes',
]) {
  const { error } = await admin.from(table).select('id').limit(1)
  console.log(table, error ? error.message : 'ok')
}
