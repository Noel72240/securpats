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
const admin = createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

for (const email of ['sdis@securpats.fr', 'gendarmerie@securpats.fr']) {
  const { data: p } = await admin.from('profiles').select('id,email,role').eq('email', email).maybeSingle()
  const { data: pp } = await admin
    .from('pro_profiles')
    .select('permission_level,validated_at,mfa_required,org_id')
    .eq('user_id', p.id)
    .maybeSingle()
  const { data: o } = await admin
    .from('pro_organizations')
    .select('name,kind,validated_at')
    .eq('id', pp.org_id)
    .maybeSingle()
  console.log({
    email,
    role: p.role,
    permission: pp.permission_level,
    validated: Boolean(pp.validated_at),
    mfaRequired: pp.mfa_required,
    org: o?.name,
    kind: o?.kind,
    orgValidated: Boolean(o?.validated_at),
  })
}
