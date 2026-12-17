import type { VercelRequest, VercelResponse } from '@vercel/node'
import { applyCors } from '../../server/lib/cors.js'
import { verifyRequestUser } from '../../server/lib/verify-auth.js'
import { isFcmConfigured } from '../../server/lib/fcm.js'
import { sendPushToUserIds } from '../../server/lib/push-notify.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = (req.body || {}) as { userId?: string; email?: string }
  if (!body.userId) {
    return res.status(400).json({ error: 'userId manquant' })
  }

  const auth = await verifyRequestUser(req.headers.authorization, body.userId, body.email || '')
  if (auth.valid === false) {
    return res.status(401).json({ error: auth.error })
  }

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
      error:
        result.errors[0]
        || 'Aucun appareil enregistré. Ouvrez l’app Android, acceptez les notifications, reconnectez-vous.',
      ...result,
      fcmConfigured: true,
    })
  }

  return res.status(200).json({ ok: true, fcmConfigured: true, ...result })
}
