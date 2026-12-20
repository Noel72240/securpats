import { createClient } from '@supabase/supabase-js'
import { escapeHtml, sendEmail } from './emergency-notify.js'
import { getSupabaseAdmin } from './supabase-admin.js'

const STATUS_FR: Record<string, string> = {
  pending: 'En attente de prise en charge',
  proposed: 'Proposée à un partenaire',
  accepted: 'Acceptée',
  refused: 'Refusée',
  in_progress: 'En cours',
  animal_secured: 'Animal sécurisé',
  completed: 'Terminée',
  cancelled: 'Annulée',
}

function adminRecipients(): string[] {
  const raw = [process.env.MISSION_NOTIFY_EMAIL, process.env.ADMIN_EMAIL, 'contact@securpats.fr']
  return [...new Set(raw.map((v) => String(v || '').trim().toLowerCase()).filter((v) => v.includes('@')))]
}

export async function sendCareMissionEmails(
  authHeader: string | undefined,
  missionId: string,
  event: 'created' | 'status',
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!authHeader?.startsWith('Bearer ')) {
    return { status: 401, body: { error: 'Session requise' } }
  }
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const admin = getSupabaseAdmin()
  if (!url || !anonKey || !admin) {
    return { status: 500, body: { error: 'Serveur non configuré' } }
  }

  const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: authData, error: authErr } = await anon.auth.getUser(authHeader.slice(7))
  if (authErr || !authData.user) return { status: 401, body: { error: 'Session invalide' } }
  if (!missionId) return { status: 400, body: { error: 'missionId requis' } }

  const { data: mission, error } = await admin
    .from('animal_partner_missions')
    .select('id, status, motif, urgency, location_text, professional_type, duration_label, scheduled_at, extra_notes, owner_label, animals_label, triggered_by, triggered_by_label, triggered_by_role, partner_id, claimed_by')
    .eq('id', missionId)
    .maybeSingle()
  if (error || !mission) return { status: 404, body: { error: 'Mission introuvable' } }

  const userId = authData.user.id
  const { data: profile } = await admin.from('profiles').select('role').eq('id', userId).maybeSingle()
  let partnerName = ''
  let partnerEmail = ''
  let partnerUser = false
  if (mission.partner_id) {
    const { data: partner } = await admin
      .from('animal_partners')
      .select('user_id, company_name, contact_email')
      .eq('id', mission.partner_id)
      .maybeSingle()
    partnerUser = partner?.user_id === userId
    partnerName = partner?.company_name || ''
    partnerEmail = partner?.contact_email || ''
  }

  const role = profile?.role
  const allowed =
    role === 'admin' ||
    role === 'pro_rescue' ||
    mission.triggered_by === userId ||
    partnerUser ||
    mission.claimed_by === userId
  if (!allowed) return { status: 403, body: { error: 'Non autorisé' } }

  const statusLabel = STATUS_FR[mission.status] || mission.status
  const subject =
    event === 'created'
      ? `SécurPats — nouvelle demande de mission (${statusLabel})`
      : `SécurPats — mission ${statusLabel}`

  const lines = [
    `<p><strong>${escapeHtml(subject.replace('SécurPats — ', ''))}</strong></p>`,
    `<p>Déclenchée par : ${escapeHtml(mission.triggered_by_label || mission.triggered_by_role || '—')}</p>`,
    `<p>Statut : ${escapeHtml(statusLabel)}</p>`,
    `<p>Propriétaire : ${escapeHtml(mission.owner_label || '—')}</p>`,
    `<p>Animaux : ${escapeHtml(mission.animals_label || '—')}</p>`,
    `<p>Motif : ${escapeHtml(mission.motif || '—')}</p>`,
    `<p>Urgence : ${escapeHtml(mission.urgency || '—')}</p>`,
    `<p>Lieu : ${escapeHtml(mission.location_text || '—')}</p>`,
    `<p>Date : ${escapeHtml(mission.scheduled_at ? new Date(mission.scheduled_at).toLocaleString('fr-FR') : '—')}</p>`,
    `<p>Durée estimée : ${escapeHtml(mission.duration_label || '—')}</p>`,
    `<p>Professionnel recherché : ${escapeHtml(mission.professional_type || '—')}</p>`,
    `<p>Partenaire : ${escapeHtml(partnerName || 'non désigné')}</p>`,
    mission.extra_notes ? `<p>Complément : ${escapeHtml(mission.extra_notes)}</p>` : '',
    `<p><a href="https://www.securpats.fr/admin/missions">Ouvrir la gestion des missions</a></p>`,
  ].join('')

  const sent: string[] = []
  for (const to of adminRecipients()) {
    const result = await sendEmail(to, subject, lines)
    if (result.sent && result.to) sent.push(result.to)
  }

  if (event === 'created' && mission.status === 'proposed' && partnerEmail) {
    const partnerHtml = [
      `<p>Une mission SécurPats vous est proposée.</p>`,
      `<p>Motif : ${escapeHtml(mission.motif || '—')}</p>`,
      `<p>Lieu : ${escapeHtml(mission.location_text || '—')}</p>`,
      `<p>Urgence : ${escapeHtml(mission.urgency || '—')}</p>`,
      `<p>Durée estimée : ${escapeHtml(mission.duration_label || '—')}</p>`,
      `<p>Les coordonnées complètes sont visibles après acceptation dans votre espace partenaire.</p>`,
      `<p><a href="https://www.securpats.fr/partenaire/missions?tab=propositions">Voir la proposition</a></p>`,
    ].join('')
    const result = await sendEmail(partnerEmail, 'SécurPats — mission proposée', partnerHtml)
    if (result.sent && result.to) sent.push(result.to)
  }

  return { status: 200, body: { ok: true, sent } }
}
