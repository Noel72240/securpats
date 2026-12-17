import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Undo2 } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card, Badge } from '@/components/ui/Card'
import { useApp } from '@/contexts/AppContext'
import { apiUrl } from '@/lib/platform'
import { getSupabaseSafe } from '@/lib/supabase/client'
import { WITHDRAWAL_STATUS_LABELS } from '@/lib/legal/retractation'

type WithdrawalRow = {
  id: string
  reference: string
  consumer_email: string
  consumer_name: string | null
  contract_type: string
  contract_label: string
  order_number: string | null
  contracted_at: string | null
  received_at: string | null
  deadline_at: string
  requested_at: string
  early_activation_consent: boolean
  amount_paid_cents: number
  amount_refund_cents: number | null
  status: string
  refunded_at: string | null
  admin_notes: string | null
  stripe_refund_id: string | null
}

type WithdrawalEvent = {
  id: string
  withdrawal_id: string
  event_type: string
  message: string
  created_at: string
}

const STATUS_OPTIONS = Object.keys(WITHDRAWAL_STATUS_LABELS)

export default function AdminRetractationsPage() {
  const { currentUser } = useApp()
  const [rows, setRows] = useState<WithdrawalRow[]>([])
  const [events, setEvents] = useState<WithdrawalEvent[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const authHeaders = useCallback(async () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const sb = getSupabaseSafe()
    if (sb) {
      const { data: { session } } = await sb.auth.getSession()
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
    }
    return headers
  }, [])

  const load = useCallback(async () => {
    if (!currentUser) return
    setError('')
    try {
      const headers = await authHeaders()
      const qs = new URLSearchParams({
        adminUserId: currentUser.id,
        adminEmail: currentUser.email,
      })
      const res = await fetch(`${apiUrl('/api/retractation')}?scope=admin&${qs}`, { headers })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Chargement impossible')
      setRows(data.requests || [])
      setEvents(data.events || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur')
    }
  }, [authHeaders, currentUser])

  useEffect(() => {
    void load()
  }, [load])

  const postAction = async (body: Record<string, unknown>) => {
    if (!currentUser) return
    setBusy(true)
    setError('')
    setOk('')
    try {
      const headers = await authHeaders()
      const res = await fetch(apiUrl('/api/retractation'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...body,
          scope: 'admin',
          adminUserId: currentUser.id,
          adminEmail: currentUser.email,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Action impossible')
      setOk('Action enregistrée')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur')
    } finally {
      setBusy(false)
    }
  }

  const selectedRow = rows.find((r) => r.id === selected) || null
  const selectedEvents = events.filter((e) => e.withdrawal_id === selected)

  return (
    <DashboardLayout variant="admin" title="Rétractations et remboursements">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => void load()}>Actualiser</Button>
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          {ok && <p className="text-sm text-emerald-700" role="status">{ok}</p>}
        </div>

        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2 pr-3">Réf.</th>
                <th className="py-2 pr-3">Client</th>
                <th className="py-2 pr-3">Contrat</th>
                <th className="py-2 pr-3">Demande</th>
                <th className="py-2 pr-3">Limite</th>
                <th className="py-2 pr-3">Montant</th>
                <th className="py-2">Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-slate-500">Aucune demande pour le moment.</td>
                </tr>
              )}
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className={`border-b border-slate-50 cursor-pointer hover:bg-slate-50 ${selected === r.id ? 'bg-brand-50' : ''}`}
                  onClick={() => setSelected(r.id)}
                >
                  <td className="py-2 pr-3 font-mono text-xs">{r.reference}</td>
                  <td className="py-2 pr-3">
                    <div>{r.consumer_name || '—'}</div>
                    <div className="text-xs text-slate-500">{r.consumer_email}</div>
                  </td>
                  <td className="py-2 pr-3">{r.contract_label}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{new Date(r.requested_at).toLocaleString('fr-FR')}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{r.deadline_at}</td>
                  <td className="py-2 pr-3">
                    {(r.amount_paid_cents / 100).toFixed(2)} €
                    {r.amount_refund_cents != null && (
                      <div className="text-xs text-emerald-700">Remb. {(r.amount_refund_cents / 100).toFixed(2)} €</div>
                    )}
                  </td>
                  <td className="py-2">
                    <Badge variant={r.status.startsWith('refunded') ? 'success' : 'warning'}>
                      {WITHDRAWAL_STATUS_LABELS[r.status] || r.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {selectedRow && (
          <Card className="space-y-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Undo2 className="w-5 h-5" /> {selectedRow.reference}
            </h2>
            <dl className="grid sm:grid-cols-2 gap-3 text-sm">
              <div><dt className="text-slate-500">N° commande</dt><dd>{selectedRow.order_number || '—'}</dd></div>
              <div><dt className="text-slate-500">Souscription / réception</dt><dd>{selectedRow.contracted_at || selectedRow.received_at || '—'}</dd></div>
              <div><dt className="text-slate-500">Activation anticipée</dt><dd>{selectedRow.early_activation_consent ? 'Oui' : 'Non'}</dd></div>
              <div><dt className="text-slate-500">Remboursement</dt><dd>{selectedRow.refunded_at ? new Date(selectedRow.refunded_at).toLocaleString('fr-FR') : '—'}</dd></div>
              <div><dt className="text-slate-500">Stripe refund</dt><dd className="font-mono text-xs">{selectedRow.stripe_refund_id || '—'}</dd></div>
            </dl>

            <div className="flex flex-wrap gap-2 items-end">
              <label className="text-sm">
                Statut
                <select
                  className="ml-2 rounded-lg border border-slate-200 px-2 py-1.5"
                  value={selectedRow.status}
                  disabled={busy}
                  onChange={(e) => void postAction({ action: 'set_status', withdrawalId: selectedRow.id, status: e.target.value })}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{WITHDRAWAL_STATUS_LABELS[s]}</option>
                  ))}
                </select>
              </label>
              <Button
                size="sm"
                disabled={busy || Boolean(selectedRow.stripe_refund_id)}
                onClick={() => void postAction({ action: 'refund', withdrawalId: selectedRow.id, mode: 'full' })}
              >
                Remboursement total
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || Boolean(selectedRow.stripe_refund_id) || !selectedRow.early_activation_consent}
                onClick={() => void postAction({ action: 'refund', withdrawalId: selectedRow.id, mode: 'proportional' })}
              >
                Remboursement proportionnel
              </Button>
            </div>

            <div className="flex gap-2">
              <input
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                placeholder="Note / échange (historique conservé)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !note.trim()}
                onClick={() => {
                  void postAction({ action: 'add_note', withdrawalId: selectedRow.id, message: note.trim() })
                  setNote('')
                }}
              >
                Ajouter
              </Button>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Historique des échanges</h3>
              <ul className="space-y-2 text-sm">
                {selectedEvents.length === 0 && <li className="text-slate-500">Aucun événement</li>}
                {selectedEvents.map((ev) => (
                  <li key={ev.id} className="border-l-2 border-slate-200 pl-3">
                    <span className="text-xs text-slate-500">{new Date(ev.created_at).toLocaleString('fr-FR')}</span>
                    <p>{ev.message}</p>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}
