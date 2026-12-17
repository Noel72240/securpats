import type { VercelRequest, VercelResponse } from '@vercel/node'
import { applyCors } from '../../server/lib/cors.js'
import { verifyRequestUser } from '../../server/lib/verify-auth.js'
import { getSupabaseAdmin } from '../../server/lib/supabase-admin.js'
import { processWithdrawalRefund } from '../../server/lib/retractation.js'

async function assertAdmin(req: VercelRequest): Promise<{ ok: true; userId: string } | { ok: false; error: string; status: number }> {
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return

  const admin = await assertAdmin(req)
  if (!admin.ok) return res.status(admin.status).json({ error: admin.error })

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

      // Ne pas écraser silencieusement un remboursement déjà fait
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
      if (!result.ok) return res.status(400).json({ error: result.error })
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
