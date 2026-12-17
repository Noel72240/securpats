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

const { data, error } = await admin.from('animal_partners').select('id, docs_verified_at').limit(1)
if (error) {
  console.log('MISSING_OR_ERROR:', error.message)
  process.exit(2)
}
console.log('OK docs_verified_at present', data)
