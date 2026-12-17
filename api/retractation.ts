import type { VercelRequest, VercelResponse } from '@vercel/node'
import { applyCors } from '../server/lib/cors.js'
import { verifyRequestUser } from '../server/lib/verify-auth.js'
import { getSupabaseAdmin } from '../server/lib/supabase-admin.js'
import {
  createWithdrawalRequest,
  processWithdrawalRefund,
  CGV_RETRACTATION_VERSION,
} from '../server/lib/retractation.js'

async function assertAdmin(req: VercelRequest): Promise<
  { ok: true; userId: string } | { ok: false; error: string; status: number }
> {
  const userId = typeof req.body?.adminUserId === 'string' ? req.body.adminUserId
    : typeof req.query?.adminUserId === 'string' ? req.query.adminUserId
    : typeof req.headers['x-admin-user-id'] === 'string' ? req.headers['x-admin-user-id']
    : ''
  const email = typeof req.body?.adminEmail === 'string' ? req.body.adminEmail
    : typeof req.query?.adminEmail === 'string' ? req.query.adminEmail
    : ''

  if (!userId || !email) {
    return { ok: false, error: 'Identifiants admin manquants', status: 401 }
  }

  const auth = await verifyRequestUser(req.headers.authorization, userId, email)
  if (auth.valid === false) {
    return { ok: false, error: auth.error, status: 401 }
  }

  const supabase = getSupabaseAdmin()
  if (!supabase) return { ok: false, error: 'Base non configurée', status: 500 }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (profile?.role !== 'admin') {
    return { ok: false, error: 'Accès réservé aux administrateurs', status: 403 }
  }
  return { ok: true, userId }
}

async function handleRequest(req: VercelRequest, res: VercelResponse) {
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

  if (!confirm) return res.status(400).json({ error: 'Confirmation expresse requise.' })
  if (!contractType || !contractLabel) return res.status(400).json({ error: 'Contrat concerné manquant.' })

  const confEmail = String(confirmationEmail || email || '').trim()
  if (!confEmail.includes('@')) return res.status(400).json({ error: 'E-mail de confirmation requis.' })

  let authUserId: string | null = null
  if (userId && email) {
    const auth = await verifyRequestUser(req.headers.authorization, userId, email)
    if (auth.valid === false) return res.status(401).json({ error: auth.error })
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
    if (subscriptionId) {
      q = supabase.from('subscriptions').select('*').eq('id', subscriptionId).eq('owner_id', authUserId).limit(1)
    }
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

  if (result.ok === false) {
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

async function handleAdmin(req: VercelRequest, res: VercelResponse) {
  const admin = await assertAdmin(req)
  if (admin.ok === false) return res.status(admin.status).json({ error: admin.error })

  const supabase = getSupabaseAdmin()
  if (!supabase) return res.status(500).json({ error: 'Base non configurée' })

  if (req.method === 'GET') {
    const { data: rows, error } = await supabase
      .from('withdrawal_requests')
      .select('*')
      .order('requested_at', { ascending: false })
      .limit(200)
    if (error) return res.status(500).json({ error: error.message })

    const ids = (rows || []).map((r) => r.id)
    let events: Record<string, unknown>[] = []
    if (ids.length) {
      const { data: ev } = await supabase
        .from('withdrawal_events')
        .select('*')
        .in('withdrawal_id', ids)
        .order('created_at', { ascending: true })
      events = ev || []
    }
    return res.status(200).json({ requests: rows || [], events })
  }

  if (req.method === 'POST') {
    const action = req.body?.action as string
    const withdrawalId = String(req.body?.withdrawalId || '')
    if (!withdrawalId) return res.status(400).json({ error: 'withdrawalId requis' })

    if (action === 'set_status') {
      const status = String(req.body?.status || '')
      const allowed = [
        'received', 'processing', 'awaiting_return', 'refunded_full', 'refunded_partial',
        'out_of_time', 'legal_exception', 'cancelled_duplicate',
      ]
      if (!allowed.includes(status)) return res.status(400).json({ error: 'Statut invalide' })

      const { data: current } = await supabase.from('withdrawal_requests').select('status, stripe_refund_id').eq('id', withdrawalId).single()
      if (current?.stripe_refund_id && (status === 'received' || status === 'processing')) {
        return res.status(400).json({ error: 'Historique de remboursement présent — statut non réversible ainsi.' })
      }

      const notes = typeof req.body?.adminNotes === 'string' ? req.body.adminNotes : undefined
      const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
      if (notes !== undefined) patch.admin_notes = notes

      const { error } = await supabase.from('withdrawal_requests').update(patch).eq('id', withdrawalId)
      if (error) return res.status(500).json({ error: error.message })

      await supabase.from('withdrawal_events').insert({
        withdrawal_id: withdrawalId,
        event_type: 'status_change',
        message: `Statut mis à jour : ${status}`,
        actor_id: admin.userId,
        meta: { status, notes: notes || null },
      })
      return res.status(200).json({ ok: true })
    }

    if (action === 'refund') {
      const mode = (req.body?.mode || 'full') as 'full' | 'partial' | 'proportional'
      const amountCents = typeof req.body?.amountCents === 'number' ? req.body.amountCents : undefined
      const result = await processWithdrawalRefund({
        withdrawalId,
        adminId: admin.userId,
        mode,
        amountCents,
        paymentIntentId: req.body?.paymentIntentId,
        chargeId: req.body?.chargeId,
      })
      if (result.ok === false) return res.status(400).json({ error: result.error })
      return res.status(200).json(result)
    }

    if (action === 'add_note') {
      const message = String(req.body?.message || '').trim()
      if (!message) return res.status(400).json({ error: 'Message requis' })
      await supabase.from('withdrawal_events').insert({
        withdrawal_id: withdrawalId,
        event_type: 'admin_note',
        message,
        actor_id: admin.userId,
      })
      return res.status(200).json({ ok: true })
    }

    return res.status(400).json({ error: 'Action inconnue' })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

/** API unifiée (Hobby : 1 fonction) — scope=admin | request (défaut). */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return

  const scope =
    (typeof req.query?.scope === 'string' && req.query.scope) ||
    (typeof req.body?.scope === 'string' && req.body.scope) ||
    (req.method === 'GET' ? 'admin' : 'request')

  if (scope === 'admin') return handleAdmin(req, res)
  return handleRequest(req, res)
}
