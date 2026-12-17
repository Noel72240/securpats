import { useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { useApp } from '@/contexts/AppContext'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'

const CHANNELS = [
  { id: 'phone', label: 'Téléphone' },
  { id: 'sms', label: 'SMS' },
  { id: 'email', label: 'E-mail' },
  { id: 'app_notification', label: 'Notification dans l’application' },
] as const

export default function CommunicationPreferencesPage() {
  const { currentUser } = useApp()
  const [channels, setChannels] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!currentUser || !isSupabaseConfigured()) return
    void getSupabase()
      .from('profiles')
      .select('communication_channels, communication_notes')
      .eq('id', currentUser.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error && /communication_channels|column/i.test(error.message)) {
          setErr('Colonnes absentes : appliquez docs/A_APPLIQUER_SQL_057_admin_roles_audit_comms.sql')
          return
        }
        if (data) {
          setChannels(Array.isArray(data.communication_channels) ? data.communication_channels : [])
          setNotes(data.communication_notes || '')
        }
      })
  }, [currentUser?.id])

  const toggle = (id: string) => {
    setChannels((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const save = async () => {
    if (!currentUser) return
    setBusy(true)
    setErr('')
    setMsg('')
    const { error } = await getSupabase()
      .from('profiles')
      .update({
        communication_channels: channels,
        communication_notes: notes.trim(),
      })
      .eq('id', currentUser.id)
    setBusy(false)
    if (error) setErr(error.message)
    else setMsg('Préférences enregistrées.')
  }

  return (
    <DashboardLayout variant="owner" title="Mes préférences de communication">
      <div className="max-w-xl space-y-4">
        <Card padding="lg" className="space-y-4">
          <p className="text-sm text-slate-600">
            Rubrique facultative. Indiquez comment vous préférez être joint en cas de besoin. Aucun
            justificatif médical n&apos;est demandé. Ces informations ne sont consultables que par
            les personnes autorisées lorsque c&apos;est nécessaire.
          </p>
          {err && <p className="text-sm text-red-600">{err}</p>}
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-slate-800">Moyens privilégiés</legend>
            {CHANNELS.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={channels.includes(c.id)} onChange={() => toggle(c.id)} />
                {c.label}
              </label>
            ))}
          </fieldset>
          <Textarea
            label="Consignes (facultatif)"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex. Merci de privilégier les SMS, je ne peux pas répondre aux appels."
          />
          <Button loading={busy} onClick={() => void save()}>
            Enregistrer
          </Button>
        </Card>
      </div>
    </DashboardLayout>
  )
}
