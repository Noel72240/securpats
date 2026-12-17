import { getSupabaseAdmin } from './supabase-admin.js'
import { sendEmail, escapeHtml } from './emergency-notify.js'
import { stripePostForm, stripeCancelSubscription } from './stripe-api.js'

export const CGV_RETRACTATION_VERSION = '2026-12-17'

const FR_PUBLIC_HOLIDAYS = new Set([
  '2026-01-01', '2026-04-06', '2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25',
  '2026-07-14', '2026-08-15', '2026-11-01', '2026-11-11', '2026-12-25',
  '2027-01-01', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-08', '2027-05-17',
  '2027-07-14', '2027-08-15', '2027-11-01', '2027-11-11', '2027-12-25',
])

function toYmd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function isNonBusinessDay(date: Date): boolean {
  const day = date.getDay()
  if (day === 0 || day === 6) return true
  return FR_PUBLIC_HOLIDAYS.has(toYmd(date))
}

export function computeRetractationDeadline(startDate: Date | string, calendarDays = 14): Date {
  const start = typeof startDate === 'string' ? parseYmd(startDate.slice(0, 10)) : new Date(startDate)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  end.setDate(end.getDate() + calendarDays)
  while (isNonBusinessDay(end)) {
    end.setDate(end.getDate() + 1)
  }
  return end
}

export function buildWithdrawalReference(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `RET-${y}${m}${d}-${rand}`
}

export function proportionalRefundCents(params: {
  amountPaidCents: number
  periodStart: Date | string
  periodEnd: Date | string
  retractAt?: Date
}): number {
  const start = typeof params.periodStart === 'string' ? parseYmd(params.periodStart.slice(0, 10)) : params.periodStart
  const end = typeof params.periodEnd === 'string' ? parseYmd(params.periodEnd.slice(0, 10)) : params.periodEnd
  const at = params.retractAt ?? new Date()
  const totalMs = end.getTime() - start.getTime()
  if (totalMs <= 0) return params.amountPaidCents
  const remainingMs = Math.max(0, end.getTime() - at.getTime())
  const ratio = Math.min(1, remainingMs / totalMs)
  return Math.round(params.amountPaidCents * ratio)
}

type ContractType = 'subscription_monthly' | 'subscription_yearly' | 'shop_order' | 'care_mission'

export type CreateWithdrawalInput = {
  userId: string | null
  consumerEmail: string
  consumerName?: string
  consumerAddress?: string
  confirmationEmail: string
  contractType: ContractType
  contractLabel: string
  orderNumber?: string
  subscriptionId?: string
  stripeSessionId?: string
  stripePaymentIntentId?: string
  stripeSubscriptionId?: string
  contractedAt?: string
  receivedAt?: string
  earlyActivationConsent?: boolean
  amountPaidCents: number
  requestBody: string
  source?: string
  cgvVersion?: string
}

export async function createWithdrawalRequest(input: CreateWithdrawalInput): Promise<{
  ok: true
  id: string
  reference: string
  requestedAt: string
  deadlineAt: string
} | { ok: false; error: string; code?: string }> {
  const supabase = getSupabaseAdmin()
  if (!supabase) return { ok: false, error: 'Base non configurée' }

  const email = input.confirmationEmail.trim().toLowerCase()
  if (!email.includes('@')) return { ok: false, error: 'Adresse e-mail invalide' }

  const start = input.contractedAt || input.receivedAt || toYmd(new Date())
  const deadline = computeRetractationDeadline(start)
  const deadlineAt = toYmd(deadline)
  const today = toYmd(new Date())
  const outOfTime = today > deadlineAt

  if (input.userId && (input.subscriptionId || input.stripeSessionId || input.orderNumber)) {
    let q = supabase
      .from('withdrawal_requests')
      .select('id, reference, status')
      .eq('user_id', input.userId)
      .in('status', ['received', 'processing', 'awaiting_return'])
      .limit(1)
    if (input.subscriptionId) q = q.eq('subscription_id', input.subscriptionId)
    else if (input.stripeSessionId) q = q.eq('stripe_session_id', input.stripeSessionId)
    else if (input.orderNumber) q = q.eq('order_number', input.orderNumber)
    const { data: existing } = await q.maybeSingle()
    if (existing) {
      return {
        ok: false,
        error: `Une demande est déjà en cours (réf. ${existing.reference}).`,
        code: 'duplicate',
      }
    }
  }

  const reference = buildWithdrawalReference()
  const requestedAt = new Date().toISOString()
  const status = outOfTime ? 'out_of_time' : 'received'

  const row = {
    reference,
    user_id: input.userId,
    consumer_email: input.consumerEmail.trim().toLowerCase(),
    consumer_name: input.consumerName || null,
    consumer_address: input.consumerAddress || null,
    contract_type: input.contractType,
    contract_label: input.contractLabel,
    order_number: input.orderNumber || null,
    subscription_id: input.subscriptionId || null,
    stripe_session_id: input.stripeSessionId || null,
    stripe_payment_intent_id: input.stripePaymentIntentId || null,
    stripe_subscription_id: input.stripeSubscriptionId || null,
    contracted_at: input.contractedAt || null,
    received_at: input.receivedAt || null,
    deadline_at: deadlineAt,
    requested_at: requestedAt,
    confirmation_email: email,
    request_body: input.requestBody,
    early_activation_consent: Boolean(input.earlyActivationConsent),
    amount_paid_cents: input.amountPaidCents,
    status,
    cgv_version: input.cgvVersion || CGV_RETRACTATION_VERSION,
    source: input.source || 'owner_space',
  }

  const { data, error } = await supabase.from('withdrawal_requests').insert(row).select('id').single()
  if (error || !data) {
    console.error('[withdrawal create]', error?.message)
    return { ok: false, error: error?.message || 'Enregistrement impossible' }
  }

  await supabase.from('withdrawal_events').insert({
    withdrawal_id: data.id,
    event_type: 'request_received',
    message: outOfTime
      ? 'Demande enregistrée hors délai légal — à examiner.'
      : 'Demande de rétractation enregistrée.',
    actor_id: input.userId,
    meta: { reference, status },
  })

  if (input.stripeSubscriptionId && !outOfTime) {
    try {
      await stripeCancelSubscription(input.stripeSubscriptionId)
      await supabase.from('withdrawal_events').insert({
        withdrawal_id: data.id,
        event_type: 'subscription_cancelled',
        message: 'Abonnement Stripe annulé pour empêcher tout nouveau prélèvement.',
        actor_id: input.userId,
      })
      if (input.subscriptionId) {
        await supabase
          .from('subscriptions')
          .update({ status: 'cancelled', auto_renew: false })
          .eq('id', input.subscriptionId)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Annulation Stripe échouée'
      console.error('[withdrawal cancel sub]', msg)
      await supabase.from('withdrawal_events').insert({
        withdrawal_id: data.id,
        event_type: 'subscription_cancel_failed',
        message: msg,
        actor_id: input.userId,
      })
    }
  }

  await sendWithdrawalAckEmail({
    to: email,
    reference,
    requestedAt,
    contractLabel: input.contractLabel,
  })

  return { ok: true, id: data.id, reference, requestedAt, deadlineAt }
}

export async function sendWithdrawalAckEmail(params: {
  to: string
  reference: string
  requestedAt: string
  contractLabel: string
}): Promise<void> {
  const when = new Date(params.requestedAt).toLocaleString('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  })
  const html = `
    <p>Bonjour,</p>
    <p>Nous vous confirmons la réception de votre demande de rétractation concernant votre abonnement ou votre commande SecurPats.</p>
    <ul>
      <li><strong>Référence :</strong> ${escapeHtml(params.reference)}</li>
      <li><strong>Date et heure de réception :</strong> ${escapeHtml(when)}</li>
      <li><strong>Produit ou abonnement concerné :</strong> ${escapeHtml(params.contractLabel)}</li>
    </ul>
    <p>Votre demande sera traitée conformément aux dispositions du Code de la consommation.</p>
    <p>Vous recevrez les informations relatives à votre éventuel remboursement ainsi que, si nécessaire, les modalités de retour de votre commande.</p>
    <p>Cordialement,<br/>L’équipe SecurPats</p>
  `
  await sendEmail(params.to, 'Confirmation de votre demande de rétractation – SecurPats', html)
}

export async function processWithdrawalRefund(params: {
  withdrawalId: string
  adminId: string
  mode: 'full' | 'partial' | 'proportional'
  amountCents?: number
  paymentIntentId?: string
  chargeId?: string
}): Promise<{ ok: true; refundId: string; amountCents: number } | { ok: false; error: string }> {
  const supabase = getSupabaseAdmin()
  if (!supabase) return { ok: false, error: 'Base non configurée' }

  const { data: row, error } = await supabase
    .from('withdrawal_requests')
    .select('*')
    .eq('id', params.withdrawalId)
    .single()
  if (error || !row) return { ok: false, error: 'Demande introuvable' }

  if (row.stripe_refund_id) {
    return { ok: false, error: 'Remboursement déjà effectué (anti-doublon).' }
  }
  if (row.status === 'refunded_full' || row.status === 'refunded_partial') {
    return { ok: false, error: 'Statut déjà remboursé.' }
  }

  let amount = params.amountCents ?? row.amount_paid_cents
  if (params.mode === 'proportional' && row.contracted_at) {
    const periodDays = row.contract_type === 'subscription_yearly' ? 365 : 30
    const end = new Date(row.contracted_at)
    end.setDate(end.getDate() + periodDays)
    amount = proportionalRefundCents({
      amountPaidCents: row.amount_paid_cents,
      periodStart: row.contracted_at,
      periodEnd: toYmd(end),
      retractAt: new Date(row.requested_at),
    })
  }
  if (params.mode === 'full') amount = row.amount_paid_cents
  if (amount <= 0) return { ok: false, error: 'Montant de remboursement invalide' }

  const pi = params.paymentIntentId || row.stripe_payment_intent_id
  const charge = params.chargeId || row.stripe_charge_id
  if (!pi && !charge) {
    return { ok: false, error: 'Aucun payment_intent / charge Stripe lié — remboursement manuel requis.' }
  }

  const fields: Record<string, string> = {
    amount: String(amount),
    reason: 'requested_by_customer',
    'metadata[withdrawal_id]': row.id,
    'metadata[reference]': row.reference,
  }
  if (pi) fields.payment_intent = pi
  else if (charge) fields.charge = charge

  let refund: { id: string }
  try {
    refund = await stripePostForm<{ id: string }>('/refunds', fields)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur Stripe refund'
    await supabase.from('withdrawal_events').insert({
      withdrawal_id: row.id,
      event_type: 'refund_failed',
      message: msg,
      actor_id: params.adminId,
    })
    return { ok: false, error: msg }
  }

  const status = amount >= row.amount_paid_cents ? 'refunded_full' : 'refunded_partial'
  const refundedAt = new Date().toISOString()
  await supabase
    .from('withdrawal_requests')
    .update({
      status,
      amount_refund_cents: amount,
      stripe_refund_id: refund.id,
      refunded_at: refundedAt,
      updated_at: refundedAt,
    })
    .eq('id', row.id)

  await supabase.from('withdrawal_events').insert({
    withdrawal_id: row.id,
    event_type: 'refund_done',
    message: `Remboursement ${status === 'refunded_full' ? 'total' : 'partiel'} : ${(amount / 100).toFixed(2)} € (Stripe ${refund.id}).`,
    actor_id: params.adminId,
    meta: { refundId: refund.id, amountCents: amount },
  })

  return { ok: true, refundId: refund.id, amountCents: amount }
}
