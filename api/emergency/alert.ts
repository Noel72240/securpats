import type { VercelRequest, VercelResponse } from '@vercel/node'
import { applyCors } from '../../server/lib/cors.js'
import { verifyRequestUser } from '../../server/lib/verify-auth.js'
import {
  confirmEmergencyReferent,
  getConfirmPreview,
  getReferentRescueFiche,
  loadEmergencyContextForOwnerPet,
  loadEmergencyContextFromOwnerToken,
  respondEmergencyReferent,
  triggerEmergencyAlert,
} from '../../server/lib/emergency-alert.js'
import { isEmailConfigured, isSmsConfigured, notifyReferentsFullEmergency, type ReferentContact } from '../../server/lib/emergency-notify.js'
import { checkRateLimitAsync, pruneRateLimits } from '../../server/lib/rate-limit.js'
import {
  startPublicSignalement,
  verifyPublicSignalement,
} from '../../server/lib/public-signalement.js'
import { verifyProAlertUser, verifyProRescueUser } from '../../server/lib/verify-pro.js'
import { getSupabaseAdmin } from '../../server/lib/supabase-admin.js'
import {
  buildProOwnerRescueFiche,
  buildProPetRescueFiche,
} from '../../server/lib/pro-rescue.js'
import { loginProWithIdentifier } from '../../server/lib/pro-login.js'
import { sendCareMissionEmails } from '../../server/lib/care-mission-email.js'

function clientIp(req: VercelRequest): string {
  const xf = req.headers['x-forwarded-for']
  if (typeof xf === 'string' && xf.trim()) return xf.split(',')[0]!.trim()
  if (Array.isArray(xf) && xf[0]) return String(xf[0]).split(',')[0]!.trim()
  return req.socket?.remoteAddress || 'unknown'
}

async function rateLimited(
  res: VercelResponse,
  key: string,
  opts: { limit: number; windowMs: number },
  message: string,
): Promise<boolean> {
  const result = await checkRateLimitAsync(key, opts)
  if (result.ok === true) return false
  const retryAfterSec = result.retryAfterSec
  res.setHeader('Retry-After', String(retryAfterSec))
  res.status(429).json({
    error: message.replace('{min}', String(Math.ceil(retryAfterSec / 60))),
  })
  return true
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = (req.body || {}) as Record<string, unknown>
  const action =
    (body.action as string) ||
    (typeof req.query?.legacy === 'string' ? req.query.legacy : '')

  if (action === 'care-mission-notify') {
    const missionId = typeof body.missionId === 'string' ? body.missionId : ''
    const event = body.event === 'status' ? 'status' : 'created'
    const result = await sendCareMissionEmails(req.headers.authorization, missionId, event)
    return res.status(result.status).json(result.body)
  }

  // Hobby: push test fusionné ici (ex-/api/push/test)
  if (action === 'push-test') {
    const { isFcmConfigured } = await import('../../server/lib/fcm.js')
    const { sendPushToUserIds } = await import('../../server/lib/push-notify.js')
    const userId = typeof body.userId === 'string' ? body.userId : ''
    const email = typeof body.email === 'string' ? body.email : ''
    if (!userId) return res.status(400).json({ error: 'userId manquant' })
    const auth = await verifyRequestUser(req.headers.authorization, userId, email)
    if (auth.valid === false) return res.status(401).json({ error: auth.error })
    if (!isFcmConfigured()) {
      return res.status(503).json({
        error:
          'Push serveur non configuré. Ajoutez FIREBASE_SERVICE_ACCOUNT_JSON (compte de service Firebase) sur Vercel.',
        fcmConfigured: false,
      })
    }
    const result = await sendPushToUserIds([auth.userId], {
      title: 'SécurPats — test',
      body: 'Les notifications push fonctionnent sur cet appareil.',
      data: { path: '/proprietaire' },
    })
    if (result.sent === 0) {
      return res.status(400).json({
        error: result.errors[0] || 'Aucun appareil enregistré pour ce compte.',
        fcmConfigured: true,
        sent: 0,
      })
    }
    return res.status(200).json({ ok: true, fcmConfigured: true, sent: result.sent })
  }

  pruneRateLimits()
  const ip = clientIp(req)

  // Connexion pro par identifiant (sans boîte mail)
  if (action === 'pro-login') {
    const loginId = typeof body.loginId === 'string' ? body.loginId : ''
    const password = typeof body.password === 'string' ? body.password : ''
    if (
      await rateLimited(
        res,
        `pro-login:ip:${ip}`,
        { limit: 20, windowMs: 60 * 60 * 1000 },
        'Trop de tentatives. Réessayez dans {min} min.',
      )
    ) {
      return
    }
    const result = await loginProWithIdentifier(loginId, password)
    if (result.ok === false) return res.status(401).json({ error: result.error })
    return res.status(200).json({
      ok: true,
      loginId: result.loginId,
      session: {
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        expires_in: result.expires_in,
        expires_at: result.expires_at,
        token_type: result.token_type,
      },
    })
  }

  // Fiche pro (référents + directives décès) — sans nouvelle function Vercel
  if (action === 'pro-rescue-fiche') {
    const tokenType = body.tokenType as 'pet' | 'owner' | undefined
    const qrToken = (body.qrToken as string | undefined)?.trim()
    if (!tokenType || !qrToken) {
      return res.status(400).json({ error: 'tokenType et qrToken requis' })
    }
    if (
      await rateLimited(
        res,
        `pro-fiche:ip:${ip}`,
        { limit: 60, windowMs: 60 * 60 * 1000 },
        'Trop de consultations. Réessayez dans {min} min.',
      )
    ) {
      return
    }

    const proAuth = await verifyProRescueUser(req.headers.authorization)
    if (proAuth.ok === false) return res.status(403).json({ error: proAuth.error })

    const canAlert =
      proAuth.permissionLevel === 'alert' || proAuth.permissionLevel === 'org_admin'

    const result =
      tokenType === 'pet'
        ? await buildProPetRescueFiche(qrToken, proAuth.userId, canAlert)
        : await buildProOwnerRescueFiche(qrToken, proAuth.userId, canAlert)

    if (result.error) return res.status(500).json({ error: result.error })
    if (!result.data) return res.status(404).json({ error: 'Fiche introuvable' })
    return res.status(200).json({ ok: true, data: result.data })
  }

  // Priorité 2 — signalement public (email, sans SMS)
  if (action === 'start-signalement') {
    const tokenType = body.tokenType as 'pet' | 'owner' | undefined
    const qrToken = (body.qrToken as string | undefined)?.trim()
    const motif = (body.motif as string | undefined)?.trim()
    const details = (body.details as string | undefined) || ''
    const email = (body.email as string | undefined) || ''
    const phone = (body.phone as string | undefined) || ''
    const deviceId = (body.deviceId as string | undefined) || 'unknown'

    if (!tokenType || !qrToken || !motif || !email) {
      return res.status(400).json({ error: 'Paramètres manquants' })
    }

    if (
      (await rateLimited(res, `signalement:ip:${ip}`, { limit: 8, windowMs: 60 * 60 * 1000 }, 'Trop de tentatives. Réessayez dans {min} min.')) ||
      (await rateLimited(res, `signalement:qr:${qrToken}`, { limit: 6, windowMs: 60 * 60 * 1000 }, 'Trop de signalements pour ce QR. Réessayez dans {min} min.')) ||
      (await rateLimited(
        res,
        `signalement:email:${email.trim().toLowerCase()}`,
        { limit: 5, windowMs: 60 * 60 * 1000 },
        'Trop de signalements avec cet email. Réessayez dans {min} min.',
      )) ||
      (await rateLimited(res, `signalement:device:${deviceId}`, { limit: 8, windowMs: 60 * 60 * 1000 }, 'Trop de tentatives depuis cet appareil. Réessayez plus tard.'))
    ) {
      return
    }

    const result = await startPublicSignalement({
      tokenType,
      qrToken,
      motif,
      details,
      email,
      phone,
      ip,
      deviceId,
    })
    if (result.ok === false) return res.status(400).json({ error: result.error })
    return res.status(200).json(result)
  }

  if (action === 'verify-signalement') {
    const signalementId = body.signalementId as string | undefined
    const code = body.code as string | undefined
    if (!signalementId || !code) {
      return res.status(400).json({ error: 'Paramètres manquants' })
    }
    if (
      await rateLimited(
        res,
        `signalement:verify:${signalementId}`,
        { limit: 8, windowMs: 15 * 60 * 1000 },
        'Trop de tentatives de code. Relancez le signalement.',
      )
    ) {
      return
    }
    const result = await verifyPublicSignalement({ signalementId, code })
    if (result.ok === false) return res.status(400).json({ error: result.error })
    return res.status(200).json({ ok: true })
  }

  // Ancien endpoint /api/emergency/notify-referents (fusionné — limite Hobby Vercel)
  if (action === 'notify-referents' || (!action && Array.isArray(body.referents))) {
    const {
      userId,
      ownerEmail,
      ownerName,
      ownerPhone,
      petName,
      petSpecies,
      petAllergies,
      vetLine,
      description,
      rescueUrl,
      referents,
    } = body as {
      userId?: string
      ownerEmail?: string
      ownerName?: string
      ownerPhone?: string
      petName?: string
      petSpecies?: string
      petAllergies?: string
      vetLine?: string
      description?: string
      rescueUrl?: string
      referents?: ReferentContact[]
    }

    if (!userId || !ownerEmail || !petName || !description || !referents?.length) {
      return res.status(400).json({ error: 'Paramètres manquants' })
    }

    const auth = await verifyRequestUser(req.headers.authorization, userId, ownerEmail)
    if (auth.valid === false) {
      return res.status(401).json({ error: auth.error })
    }

    const appUrl = (process.env.VITE_APP_URL || 'https://www.securpats.fr').replace(/\/$/, '')

    const { emailsSent, smsSent, results } = await notifyReferentsFullEmergency(referents, {
      ownerName: ownerName || 'Le propriétaire',
      ownerPhone,
      petName,
      petSpecies,
      petAllergies,
      vetLine,
      description,
      rescueUrl,
      appUrl,
    })

    const anyChannelConfigured = isEmailConfigured() || isSmsConfigured()
    const anyNotificationSent = emailsSent > 0 || smsSent > 0

    let error: string | undefined
    if (!anyChannelConfigured) {
      error = 'Aucun canal configuré — ajoutez BREVO_API_KEY (email et SMS) ou RESEND_API_KEY sur Vercel.'
    } else if (!anyNotificationSent) {
      error = results
        .flatMap(r => [
          r.emailError && r.email ? `${r.name} (email) : ${r.emailError}` : null,
          r.smsError && r.phone ? `${r.name} (SMS) : ${r.smsError}` : null,
        ])
        .filter(Boolean)
        .join(' | ') || 'Aucune notification envoyée'
    }

    return res.status(200).json({
      emailsSent,
      smsSent,
      results,
      emailConfigured: isEmailConfigured(),
      smsConfigured: isSmsConfigured(),
      error,
    })
  }

  if (action === 'fiche') {
    const confirmToken = typeof body.confirmToken === 'string' ? body.confirmToken.trim() : ''
    if (!confirmToken) return res.status(400).json({ error: 'Token manquant' })
    if (
      await rateLimited(
        res,
        `referent-fiche:ip:${ip}`,
        { limit: 40, windowMs: 60 * 60 * 1000 },
        'Trop de consultations. Réessayez dans {min} min.',
      )
    ) {
      return
    }
    const result = await getReferentRescueFiche(confirmToken)
    if (result.ok === false) return res.status(result.status).json({ error: result.error })
    return res.status(200).json({ ok: true, data: result.data })
  }

  if (action === 'status') {
    const confirmToken = body.confirmToken as string | undefined
    if (!confirmToken) return res.status(400).json({ error: 'Token manquant' })
    const preview = await getConfirmPreview(confirmToken)
    if (!preview) return res.status(404).json({ error: 'Lien invalide' })
    return res.status(200).json({ preview })
  }

  if (action === 'confirm') {
    const confirmToken = body.confirmToken as string | undefined
    if (!confirmToken) return res.status(400).json({ error: 'Token manquant' })
    const result = await confirmEmergencyReferent(confirmToken)
    if (result.ok === false) return res.status(400).json({ error: result.error })
    return res.status(200).json(result)
  }

  if (action === 'respond') {
    const confirmToken = body.confirmToken as string | undefined
    const responseStatus = body.responseStatus as string | undefined
    if (!confirmToken) return res.status(400).json({ error: 'Token manquant' })
    if (responseStatus !== 'later' && responseStatus !== 'unavailable') {
      return res.status(400).json({ error: 'Réponse invalide' })
    }
    const result = await respondEmergencyReferent(confirmToken, responseStatus)
    if (result.ok === false) return res.status(400).json({ error: result.error })
    return res.status(200).json(result)
  }

  if (action === 'trigger') {
    const description = (body.description as string) || ''
    const source = body.source as string

    if (source === 'owner') {
      const userId = body.userId as string | undefined
      const ownerEmail = body.ownerEmail as string | undefined
      const petId = body.petId as string | undefined

      if (!userId || !ownerEmail || !petId) {
        return res.status(400).json({ error: 'Paramètres manquants' })
      }

      const auth = await verifyRequestUser(req.headers.authorization, userId, ownerEmail)
      if (auth.valid === false) return res.status(401).json({ error: auth.error })

      const ctx = await loadEmergencyContextForOwnerPet(userId, petId)
      if (!ctx) return res.status(404).json({ error: 'Animal ou référents introuvables' })

      const result = await triggerEmergencyAlert({
        ctx,
        description,
        triggeredBy: 'owner',
      })

      if (result.ok === false) return res.status(500).json({ error: result.error })
      return res.status(200).json(result)
    }

    if (source === 'public') {
      // Note cliente : un simple scan / inconnu ne doit plus déclencher d'alerte.
      // Parcours public = signalement « à vérifier » (email) — Priorité 2.
      return res.status(403).json({
        error:
          'Le déclenchement d’alerte n’est plus possible depuis un scan public. Utilisez « Signaler une situation » ou un compte professionnel habilité.',
      })
    }

    if (source === 'pro') {
      const petId = body.petId as string | undefined
      const ownerQrToken = (body.ownerQrToken as string | undefined)?.trim()
      const proAuth = await verifyProAlertUser(req.headers.authorization)
      if (proAuth.ok === false) return res.status(403).json({ error: proAuth.error })

      let ctx = null as Awaited<ReturnType<typeof loadEmergencyContextForOwnerPet>>
      if (petId) {
        const admin = getSupabaseAdmin()
        const { data: pet } = admin
          ? await admin.from('pets').select('id, owner_id').eq('id', petId).maybeSingle()
          : { data: null }
        if (!pet) return res.status(404).json({ error: 'Animal introuvable' })
        ctx = await loadEmergencyContextForOwnerPet(pet.owner_id as string, petId)
      } else if (ownerQrToken) {
        ctx = await loadEmergencyContextFromOwnerToken(ownerQrToken)
      } else {
        return res.status(400).json({ error: 'petId ou ownerQrToken requis' })
      }

      if (!ctx) return res.status(404).json({ error: 'Contexte urgence introuvable (référents ?)' })

      const result = await triggerEmergencyAlert({
        ctx,
        description,
        triggeredBy: 'pro',
      })
      if (result.ok === false) return res.status(500).json({ error: result.error })

      try {
        const admin = getSupabaseAdmin()
        if (admin) {
          await admin.from('pro_access_logs').insert({
            user_id: proAuth.userId,
            action: 'trigger_alert',
            token_type: petId ? 'pet' : 'owner',
            qr_token: ownerQrToken || null,
            pet_id: ctx.petId,
            owner_id: ctx.ownerId,
            meta: { source: 'pro', permission: proAuth.permissionLevel },
          })
        }
      } catch (e) {
        console.error('[alert] pro log', e)
      }

      return res.status(200).json(result)
    }

    return res.status(400).json({ error: 'Source invalide' })
  }

  return res.status(400).json({ error: 'Action invalide' })
}
