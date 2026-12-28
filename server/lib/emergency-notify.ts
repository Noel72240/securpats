export type ReferentContact = {
  firstName: string
  lastName: string
  email: string
  phone: string
  priority: number
  /** Fiche de secours réservée au référent, après confirmation de l'urgence. */
  ficheUrl?: string
}

export type NotifyResult = {
  name: string
  email: string
  phone: string
  emailSent: boolean
  smsSent: boolean
  emailError?: string
  smsError?: string
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function normalizeFrenchPhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('33') && digits.length >= 11) return `+${digits}`
  if (digits.startsWith('0') && digits.length === 10) return `+33${digits.slice(1)}`
  if (digits.length >= 9) return `+${digits}`
  return null
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim())
}

export function isSmsConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY?.trim())
}

function smsSender(): string {
  const raw = (process.env.BREVO_SMS_SENDER || 'SECURPATS').replace(/[^A-Za-z0-9]/g, '')
  return (raw || 'SECURPATS').slice(0, 11)
}

/** Texte compatible SMS GSM : pas d’accents ni d’emoji, pour rester lisible et court. */
export function toSmsText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function sendSms(phone: string, content: string) {
  const apiKey = process.env.BREVO_API_KEY?.trim()
  if (!apiKey) return { sent: false, error: 'BREVO_API_KEY non configurée', to: null as string | null }

  const e164 = normalizeFrenchPhone(phone)
  if (!e164) return { sent: false, error: 'Numéro invalide pour SMS', to: null as string | null }

  const recipient = e164.replace(/\D/g, '')
  const body = toSmsText(content).slice(0, 320)
  if (!body) return { sent: false, error: 'Message SMS vide', to: recipient }

  console.info('[sendSms] sending', { to: recipient, sender: smsSender() })

  const res = await fetch('https://api.brevo.com/v3/transactionalSMS/send', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: smsSender(),
      recipient,
      content: body,
      type: 'transactional',
      tag: 'securpats-urgence',
    }),
  })

  if (!res.ok) {
    const raw = await res.text()
    console.error('[sendSms] Brevo error:', res.status, raw, { to: recipient })
    let error = raw || res.statusText
    try {
      const parsed = JSON.parse(raw) as { message?: string }
      if (parsed.message) error = parsed.message
    } catch {
      /* corps non JSON */
    }
    if (/unrecognised IP|unrecognized IP|authorised_ips|authorized_ips/i.test(error)) {
      error =
        'Brevo refuse l’adresse IP du serveur. Désactivez la restriction d’IP, ou autorisez les IP, dans Brevo → Sécurité.'
    } else if (/not authorized for resource/i.test(error)) {
      error = 'La clé Brevo n’a pas la permission d’envoyer des SMS transactionnels.'
    } else if (/not enough credit|insufficient credit|credit/i.test(error)) {
      error = 'Crédits SMS Brevo insuffisants.'
    }
    return { sent: false, error, to: recipient }
  }

  return { sent: true, error: null as string | null, to: recipient }
}

export function buildConfirmRequestSms(data: {
  petName: string
  confirmUrl: string
}): string {
  return toSmsText(`SecurPats: urgence ${data.petName}. Confirmez votre disponibilite: ${data.confirmUrl}`)
}

/** N'accepte que la fiche référent post-confirmation, jamais la page publique de signalement. */
export function referentFicheUrl(url?: string): string | undefined {
  const value = url?.trim()
  if (!value) return undefined
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined
    if (!/^\/urgence\/fiche\/[a-f0-9]{48}$/i.test(parsed.pathname)) return undefined
    return parsed.toString()
  } catch {
    return undefined
  }
}

export function buildEmergencySms(data: {
  petName: string
  ownerName: string
  ownerPhone?: string
  description: string
}): string {
  const parts = [
    `SecurPats URGENCE ${data.petName}`,
    data.ownerName,
    data.description.slice(0, 90),
  ]
  if (data.ownerPhone) parts.push(`Tel ${data.ownerPhone}`)
  parts.push('Les informations de la fiche de secours sont envoyees par email')
  return toSmsText(parts.join('. '))
}

function parseMailbox(raw: string): { email: string; name?: string } {
  const trimmed = raw.trim()
  const match = trimmed.match(/^(.*)<([^>]+)>$/)
  if (match) {
    const name = match[1].trim().replace(/^"|"$/g, '')
    return { email: match[2].trim(), name: name || undefined }
  }
  return { email: trimmed }
}

function emailFromAddress(): string {
  return (
    process.env.BREVO_FROM_EMAIL ||
    process.env.RESEND_FROM_EMAIL ||
    'contact@securpats.fr'
  ).trim()
}

type SendResult = { sent: boolean; error: string | null; to: string | null }

async function sendViaBrevo(
  apiKey: string,
  recipient: string,
  subject: string,
  html: string,
  rawFrom: string,
  replyTo?: string,
): Promise<SendResult> {
  const sender = parseMailbox(rawFrom.includes('<') ? rawFrom : `SécurPats <${rawFrom}>`)
  const reply = replyTo ? parseMailbox(replyTo) : undefined
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { email: sender.email, ...(sender.name ? { name: sender.name } : {}) },
      to: [{ email: recipient }],
      subject,
      htmlContent: html,
      ...(reply?.email ? { replyTo: { email: reply.email, ...(reply.name ? { name: reply.name } : {}) } } : {}),
    }),
  })

  if (!res.ok) {
    const body = await res.text()
    console.error('[sendEmail] Brevo error:', res.status, body, { to: recipient })
    let error = body || res.statusText
    try {
      const parsed = JSON.parse(body) as { message?: string }
      if (parsed.message) error = parsed.message
    } catch {
      /* corps non JSON */
    }
    if (/not authorized for resource/i.test(error)) {
      error =
        'La clé Brevo n’a pas la permission d’envoyer des emails transactionnels. Activez « Transactional emails » sur la clé API Brevo.'
    }
    return { sent: false, error, to: recipient }
  }
  return { sent: true, error: null, to: recipient }
}

async function sendViaResend(
  apiKey: string,
  recipient: string,
  subject: string,
  html: string,
  rawFrom: string,
  replyTo?: string,
): Promise<SendResult> {
  const from = rawFrom.includes('<') ? rawFrom : `SécurPats <${rawFrom}>`
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [recipient],
      subject,
      html,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  })

  if (!res.ok) {
    const body = await res.text()
    console.error('[sendEmail] Resend error:', res.status, body, { to: recipient })
    let error = body || res.statusText
    if (/only send testing emails to your own email/i.test(body)) {
      error =
        'Resend n’autorise l’envoi qu’à l’email du compte Resend. Vérifiez le domaine securpats.fr sur resend.com/domains et utilisez RESEND_FROM_EMAIL avec ce domaine.'
    }
    return { sent: false, error, to: recipient }
  }
  return { sent: true, error: null, to: recipient }
}

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  opts?: { replyTo?: string },
) {
  const brevoKey = process.env.BREVO_API_KEY?.trim()
  const resendKey = process.env.RESEND_API_KEY?.trim()
  const rawFrom = emailFromAddress()
  if (!brevoKey && !resendKey) {
    return { sent: false, error: 'Aucune clé email configurée (BREVO_API_KEY ou RESEND_API_KEY)', to: null as string | null }
  }

  const recipient = to.trim().toLowerCase()
  if (!recipient || !recipient.includes('@')) {
    return { sent: false, error: 'Destinataire email invalide', to: recipient || null }
  }

  const replyTo = (opts?.replyTo || process.env.BREVO_REPLY_TO || process.env.RESEND_REPLY_TO || '').trim() || undefined

  console.info('[sendEmail] sending', {
    to: recipient,
    from: rawFrom,
    subject,
    provider: brevoKey ? 'brevo' : 'resend',
  })

  if (brevoKey) {
    const brevoResult = await sendViaBrevo(brevoKey, recipient, subject, html, rawFrom, replyTo)
    if (brevoResult.sent || !resendKey) return brevoResult
    console.warn('[sendEmail] Brevo indisponible, repli Resend', { to: recipient, error: brevoResult.error })
  }

  return sendViaResend(resendKey as string, recipient, subject, html, rawFrom, replyTo)
}

export function buildEmergencyEmailHtml(data: {
  referentFirstName: string
  petName: string
  petSpecies?: string
  petAllergies?: string
  vetLine?: string
  ownerName: string
  ownerPhone?: string
  description: string
  rescueUrl?: string
  appUrl: string
}): string {
  const lines = [
    `<p>Bonjour <strong>${escapeHtml(data.referentFirstName)}</strong>,</p>`,
    `<p><strong>${escapeHtml(data.ownerName)}</strong> — <strong style="color:#dc2626">urgence animale</strong> concernant <strong>${escapeHtml(data.petName)}</strong>.</p>`,
    `<div style="background:#fef2f2;border-left:4px solid #dc2626;padding:14px 16px;border-radius:8px;margin:16px 0">`,
    `<p style="margin:0 0 8px;font-weight:700;color:#991b1b">Situation</p>`,
    `<p style="margin:0;color:#1e293b">${escapeHtml(data.description)}</p>`,
    `</div>`,
  ]

  if (data.petSpecies) lines.push(`<p><strong>Animal :</strong> ${escapeHtml(data.petSpecies)}</p>`)
  if (data.petAllergies) lines.push(`<p><strong>⚠ Allergies :</strong> ${escapeHtml(data.petAllergies)}</p>`)
  if (data.vetLine) lines.push(`<p><strong>Vétérinaire :</strong> ${escapeHtml(data.vetLine)}</p>`)
  if (data.ownerPhone) {
    lines.push(`<p><strong>Joindre le propriétaire :</strong> <a href="tel:${escapeHtml(data.ownerPhone)}">${escapeHtml(data.ownerPhone)}</a></p>`)
  }
  if (data.rescueUrl) {
    lines.push(
      `<p>Les informations de la fiche de secours de <strong>${escapeHtml(data.petName)}</strong> sont disponibles ci-dessous : identité, habitudes, alimentation, traitements, vétérinaire et directives du propriétaire.</p>`,
      `<p style="margin:20px 0"><a href="${escapeHtml(data.rescueUrl)}" style="display:inline-block;background:#dc2626;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700">Voir la fiche de secours</a></p>`,
    )
  }
  lines.push(
    `<p style="color:#64748b;font-size:13px">Merci de contacter le propriétaire ou un vétérinaire dans les plus brefs délais.</p>`,
    `<p style="color:#94a3b8;font-size:12px;margin-top:24px">SécurPats — ${escapeHtml(data.appUrl)}</p>`,
  )

  return `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">${lines.join('\n')}</div>`
}

export function buildConfirmRequestEmailHtml(data: {
  referentFirstName: string
  petName: string
  ownerName: string
  description: string
  confirmUrl: string
  appUrl: string
}): string {
  return `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
    <p>Bonjour <strong>${escapeHtml(data.referentFirstName)}</strong>,</p>
    <p>Une <strong style="color:#dc2626">urgence animale</strong> a été signalée pour <strong>${escapeHtml(data.petName)}</strong> (propriétaire : ${escapeHtml(data.ownerName)}).</p>
    <div style="background:#fff7ed;border-left:4px solid #ea580c;padding:14px 16px;border-radius:8px;margin:16px 0">
      <p style="margin:0;font-weight:700;color:#9a3412">Confirmation requise</p>
      <p style="margin:8px 0 0;color:#1e293b">${escapeHtml(data.description || 'Situation d\'urgence — détails sur la fiche secours.')}</p>
    </div>
    <p>Pouvez-vous prendre en charge l&apos;animal ? Cliquez pour confirmer :</p>
    <p style="margin:20px 0">
      <a href="${escapeHtml(data.confirmUrl)}" style="display:inline-block;background:#dc2626;color:#fff;padding:14px 24px;border-radius:8px;text-decoration:none;font-weight:800">Je confirme — je prends en charge</a>
    </p>
    <p style="color:#64748b;font-size:13px">Dès votre confirmation, la procédure d&apos;urgence SécurPats sera activée et tous les référents seront alertés.</p>
    <p style="color:#94a3b8;font-size:12px;margin-top:24px">SécurPats — ${escapeHtml(data.appUrl)}</p>
  </div>`
}

export async function notifyReferentsFullEmergency(
  referents: ReferentContact[],
  data: {
    ownerName: string
    ownerPhone?: string
    petName: string
    petSpecies?: string
    petAllergies?: string
    vetLine?: string
    description: string
    rescueUrl?: string
    appUrl: string
  },
): Promise<{ emailsSent: number; smsSent: number; results: NotifyResult[] }> {
  const subject = `🚨 Urgence confirmée — ${data.petName}`

  const results: NotifyResult[] = []
  let emailsSent = 0
  let smsSent = 0
  const smsBody = buildEmergencySms({
    petName: data.petName,
    ownerName: data.ownerName,
    ownerPhone: data.ownerPhone,
    description: data.description,
  })

  for (const ref of referents) {
    const name = `${ref.firstName} ${ref.lastName}`.trim()
    let emailSent = false
    let smsSentForRef = false
    let emailError: string | undefined
    let smsError: string | undefined
    const ficheUrl = referentFicheUrl(ref.ficheUrl) || referentFicheUrl(data.rescueUrl)

    const email = ref.email?.trim()
    if (email) {
      const html = buildEmergencyEmailHtml({
        referentFirstName: ref.firstName,
        petName: data.petName,
        petSpecies: data.petSpecies,
        petAllergies: data.petAllergies,
        vetLine: data.vetLine,
        ownerName: data.ownerName,
        ownerPhone: data.ownerPhone,
        description: data.description,
        rescueUrl: ficheUrl,
        appUrl: data.appUrl,
      })
      const { sent, error } = await sendEmail(email, subject, html)
      emailSent = sent
      emailError = error ?? undefined
      if (sent) emailsSent++
    } else {
      emailError = 'Email manquant'
    }

    if (ref.phone?.trim()) {
      if (!isSmsConfigured()) {
        smsError = 'SMS non configuré (BREVO_API_KEY)'
      } else {
        const { sent, error } = await sendSms(ref.phone, smsBody)
        smsSentForRef = sent
        smsError = error ?? undefined
        if (sent) smsSent++
      }
    } else {
      smsError = 'Téléphone manquant'
    }

    results.push({
      name,
      email: email || '',
      phone: ref.phone || '',
      emailSent,
      smsSent: smsSentForRef,
      emailError,
      smsError,
    })
  }

  // Push natives pour les référents qui ont l’app (même email que leur compte SécurPats)
  try {
    const { sendPushToEmails } = await import('./push-notify.js')
    for (const ref of referents) {
      const email = ref.email?.trim()
      if (!email) continue
      const ficheUrl = referentFicheUrl(ref.ficheUrl) || referentFicheUrl(data.rescueUrl)
      await sendPushToEmails([email], {
        title: `🚨 Urgence — ${data.petName}`,
        body: data.description.slice(0, 140),
        data: {
          path: ficheUrl ? new URL(ficheUrl).pathname : '/proprietaire',
        },
      })
    }
  } catch (e) {
    console.warn('[emergency-notify] push', e)
  }

  return { emailsSent, smsSent, results }
}
