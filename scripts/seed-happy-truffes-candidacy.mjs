/**
 * Fiche candidature Happy Truffes 40 (Laurence) — sans compte auth pour l’instant.
 * Usage: node scripts/seed-happy-truffes-candidacy.mjs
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
const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const admin = createClient(url, key, { auth: { persistSession: false } })

const notes = [
  'Candidature LinkedIn — retour Johanna (déc. 2026).',
  'Prénom : Laurence — 51 ans.',
  'Entreprise : Happy Truffes 40 — création prévue mai 2026.',
  'Secteur : Mimizan (Landes 40).',
  'Prestations : pet-sitting chiens, chats et NAC ; pension occasionnelle.',
  'Tél : 06 84 19 13 88.',
  'Action : échange téléphonique à organiser + vérification justificatifs (SIRET, ACACED, RC pro) avant validation / création de compte.',
].join('\n')

const { data: existing } = await admin
  .from('animal_partners')
  .select('id, company_name, contact_phone')
  .ilike('company_name', '%Happy Truffes%')
  .maybeSingle()

if (existing?.id) {
  const { error } = await admin
    .from('animal_partners')
    .update({
      contact_phone: '0684191388',
      city: 'Mimizan',
      services: ['home_visit', 'owner_home', 'sitter_home', 'emergency_board'],
      species_handled: ['dogs', 'cats', 'nac'],
      pilot_partner: true,
      notes,
      availability_status: 'unavailable',
    })
    .eq('id', existing.id)
  if (error) {
    console.error('Update failed:', error.message)
    process.exit(1)
  }
  console.log('Updated existing fiche:', existing.id)
} else {
  const { data, error } = await admin
    .from('animal_partners')
    .insert({
      company_name: 'Happy Truffes 40',
      contact_phone: '0684191388',
      city: 'Mimizan',
      services: ['home_visit', 'owner_home', 'sitter_home', 'emergency_board'],
      species_handled: ['dogs', 'cats', 'nac'],
      pilot_partner: true,
      notes,
      availability_status: 'unavailable',
      validated_at: null,
      suspended_at: null,
      user_id: null,
    })
    .select('id')
    .single()
  if (error) {
    console.error('Insert failed:', error.message)
    process.exit(1)
  }
  console.log('Created candidacy fiche:', data.id)
}

console.log('OK — Happy Truffes 40 / Laurence dans Admin → Partenaires animaliers')
