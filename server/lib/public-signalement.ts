import { createHash } from 'crypto'
import { getSupabaseAdmin } from './supabase-admin.js'
import { normalizeFrenchPhone, sendEmail, escapeHtml } from './emergency-notify.js'

/** Motifs acceptés (alignés sur EMERGENCY_SITUATIONS côté front). */
export const SIGNALEMENT_MOTIFS = [
  'Propriétaire hospitalisé',
  'Animal en divagation',
  'Accident de voiture',
  'Incendie au domicile',
  'Animal impossible à identifier',
  'Autre urgence',
  // Anciens libellés (compat)
  'Animal seul / sans surveillance apparente',
  'Propriétaire hospitalisé ou indisponible',
  'Accident / situation préoccupante',
  'Autre',
] as const

export type SignalementMotif = (typeof SIGNALEMENT_MOTIFS)[number]

function hashValue(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function normalizeEmail(email: string): string | null {
  const v = email.trim().toLowerCase()
  if (!v || !v.includes('@') || v.length > 200) return null
  return v
}

async function resolveQrContext(tokenType: 'pet' | 'owner', qrToken: string) {
  const admin = getSupabaseAdmin()
  if (!admin) return { ok: false as const, error: 'Base non configurée' }

  if (tokenType === 'pet') {
    const { data: pet } = await admin.from('pets').select('id, owner_id, name').eq('qr_token', qrToken).maybeSingle()
    if (!pet) return { ok: false as const, error: 'QR animal non reconnu' }
    return { ok: true as const, ownerId: pet.owner_id as string, petId: pet.id as string }
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('qr_token', qrToken)
    .eq('role', 'owner')
    .maybeSingle()
  if (!profile) return { ok: false as const, error: 'QR foyer non reconnu' }
  return { ok: true as const, ownerId: profile.id as string, petId: null as string | null }
}

/**
 * Signalement public — vérification par email (plus de SMS / Twilio).
 * Statut direct « à vérifier » pour les pros ; aucune alerte auto référents.
 */
export async function startPublicSignalement(input: {
  tokenType: 'pet' | 'owner'
  qrToken: string
  motif: string
  details: string
  email: string
  phone?: string
  ip: string
  deviceId: string
}): Promise<{ ok: true; signalementId: string; emailMasked: string } | { ok: false; error: string }> {
  const admin = getSupabaseAdmin()
  if (!admin) return { ok: false, error: 'Base non configurée' }

  if (!SIGNALEMENT_MOTIFS.includes(input.motif as SignalementMotif)) {
    return { ok: false, error: 'Motif invalide' }
  }

  const email = normalizeEmail(input.email)
  if (!email) return { ok: false, error: 'Email invalide' }

  const phoneE164 = input.phone?.trim() ? normalizeFrenchPhone(input.phone) : null
  if (input.phone?.trim() && !phoneE164) {
    return { ok: false, error: 'Numéro de téléphone invalide' }
  }

  const details = (input.details || '').trim().slice(0, 800)
  const ctx = await resolveQrContext(input.tokenType, input.qrToken)
  if (!ctx.ok) return { ok: false as const, error: ctx.error }

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count: emailCount } = await admin
    .from('public_signalements')
    .select('id', { count: 'exact', head: true })
    .ilike('details', `%[contact:${email}]%`)
    .gte('created_at', since)
  if ((emailCount ?? 0) >= 5) {
    return { ok: false, error: 'Trop de signalements avec cet email. Réessayez plus tard.' }
  }

  const { count: qrCount } = await admin
    .from('public_signalements')
    .select('id', { count: 'exact', head: true })
    .eq('qr_token', input.qrToken)
    .gte('created_at', since)
  if ((qrCount ?? 0) >= 8) {
    return { ok: false, error: 'Trop de signalements pour ce QR. Réessayez plus tard.' }
  }

  const contactLine = `[contact:${email}${phoneE164 ? ` / ${phoneE164}` : ''}]`
  const now = new Date().toISOString()
  const { data: row, error: insertErr } = await admin
    .from('public_signalements')
    .insert({
      token_type: input.tokenType,
      qr_token: input.qrToken,
      motif: input.motif,
      details: `${contactLine}\n${details}`.trim(),
      // Colonne historique (SMS) : on y stocke un contact téléphone si fourni, sinon un marqueur email.
      reporter_phone_e164: phoneE164 || `email:${email}`,
      status: 'a_verifier',
      sms_verified_at: now,
      ip_hash: hashValue(input.ip),
      device_hash: hashValue(input.deviceId || 'unknown'),
      owner_id: ctx.ownerId,
      pet_id: ctx.petId,
    })
    .select('id')
    .single()

  if (insertErr || !row) {
    console.error('[signalement] insert', insertErr)
    return { ok: false, error: 'Impossible d’enregistrer le signalement' }
  }

  const ackHtml = `
    <p>Bonjour,</p>
    <p>Votre signalement SécurPats a bien été enregistré (réf. <strong>${escapeHtml(row.id.slice(0, 8))}</strong>).</p>
    <p>Il sera examiné par un professionnel habilité. Aucune alerte automatique n’a été déclenchée.</p>
    <p style="color:#64748b;font-size:12px">Si vous n’êtes pas à l’origine de ce message, ignorez-le.</p>
  `
  await sendEmail(email, 'SécurPats — signalement reçu', ackHtml)

  const at = email.indexOf('@')
  const emailMasked =
    at > 1 ? `${email[0]}•••${email.slice(at - 1)}` : email
  return { ok: true, signalementId: row.id, emailMasked }
}

/** Conservé pour compat API : le flux n’utilise plus d’OTP SMS. */
export async function verifyPublicSignalement(_input: {
  signalementId: string
  code: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return {
    ok: false,
    error: 'La vérification SMS a été retirée. Relancez un signalement avec votre email.',
  }
}
