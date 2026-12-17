import type { VercelRequest, VercelResponse } from '@vercel/node'
import { applyCors } from '../../server/lib/cors.js'
import { verifyRequestUser } from '../../server/lib/verify-auth.js'
import { createWithdrawalRequest } from '../../server/lib/retractation.js'
import { getSupabaseAdmin } from '../../server/lib/supabase-admin.js'
import { CGV_RETRACTATION_VERSION } from '../../server/lib/retractation.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const {
    userId,
    email,
    confirmationEmail,
    consumerName,
    consumerAddress,
    contractType,
    contractLabel,
    orderNumber,
    subscriptionId,
    confirm,
    requestBody,
    source,
  } = req.body || {}

  if (!confirm) {
    return res.status(400).json({ error: 'Confirmation expresse requise.' })
  }
  if (!contractType || !contractLabel) {
    return res.status(400).json({ error: 'Contrat concerné manquant.' })
  }

  const confEmail = String(confirmationEmail || email || '').trim()
  if (!confEmail.includes('@')) {
    return res.status(400).json({ error: 'E-mail de confirmation requis.' })
  }

  let authUserId: string | null = null
  if (userId && email) {
    const auth = await verifyRequestUser(req.headers.authorization, userId, email)
    if (auth.valid === false) {
      return res.status(401).json({ error: auth.error })
    }
    authUserId = userId
  }

  const supabase = getSupabaseAdmin()
  let amountPaidCents = 0
  let stripeSubscriptionId: string | undefined
  let earlyActivationConsent = false
  let contractedAt: string | undefined
  let resolvedSubscriptionId: string | undefined
  let resolvedLabel = String(contractLabel)

  if (authUserId && supabase && (contractType === 'subscription_monthly' || contractType === 'subscription_yearly')) {
    let q = supabase.from('subscriptions').select('*').eq('owner_id', authUserId).order('start_date', { ascending: false }).limit(1)
    if (subscriptionId) q = supabase.from('subscriptions').select('*').eq('id', subscriptionId).eq('owner_id', authUserId).limit(1)
    const { data: sub } = await q.maybeSingle()
    if (sub) {
      resolvedSubscriptionId = sub.id
      amountPaidCents = Math.round(Number(sub.price || 0) * 100)
      stripeSubscriptionId = sub.stripe_subscription_id || undefined
      earlyActivationConsent = Boolean(sub.early_activation_requested)
      contractedAt = sub.start_date
      resolvedLabel =
        sub.plan === 'yearly'
          ? 'Abonnement annuel SecurPats (49,99 €)'
          : 'Abonnement mensuel SecurPats (4,99 €)'
    }
  }

  const bodyText =
    typeof requestBody === 'string' && requestBody.trim()
      ? requestBody.trim()
      : `Rétractation — ${resolvedLabel}${orderNumber ? ` — commande ${orderNumber}` : ''}`

  const result = await createWithdrawalRequest({
    userId: authUserId,
    consumerEmail: String(email || confEmail),
    consumerName: consumerName ? String(consumerName) : undefined,
    consumerAddress: consumerAddress ? String(consumerAddress) : undefined,
    confirmationEmail: confEmail,
    contractType,
    contractLabel: resolvedLabel,
    orderNumber: orderNumber ? String(orderNumber) : undefined,
    subscriptionId: resolvedSubscriptionId,
    stripeSubscriptionId,
    contractedAt,
    earlyActivationConsent,
    amountPaidCents,
    requestBody: bodyText,
    source: source ? String(source) : 'owner_space',
    cgvVersion: CGV_RETRACTATION_VERSION,
  })

  if (!result.ok) {
    const status = result.code === 'duplicate' ? 409 : 400
    return res.status(status).json({ error: result.error, code: result.code })
  }

  return res.status(200).json({
    ok: true,
    reference: result.reference,
    requestedAt: result.requestedAt,
    deadlineAt: result.deadlineAt,
    id: result.id,
  })
}
