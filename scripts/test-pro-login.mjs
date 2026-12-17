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

const env = loadEnv('.env')
const email = process.argv[2]
const password = process.argv[3]
const anon = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
})
const { data, error } = await anon.auth.signInWithPassword({ email, password })
if (error) {
  console.error('FAIL', error.message)
  process.exit(1)
}
console.log('OK', data.user.id, data.user.email)
await anon.auth.signOut()
