import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { CareMissionForm } from '@/components/missions/CareMissionForm'
import { Button } from '@/components/ui/Button'
import { Card, Badge } from '@/components/ui/Card'
import { updateMissionStatus } from '@/lib/partner/api'
import {
  CARE_STATUS_OPTIONS,
  careProfessionLabel,
  careStatusLabel,
  careUrgencyLabel,
  fetchCareMissions,
} from '@/lib/partner/care-missions'
import type { AnimalPartnerMission, PartnerMissionStatus } from '@/lib/partner/types'
import { formatDate } from '@/lib/utils'

export function AdminCareMissionsPanel() {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<AnimalPartnerMission[]>([])
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'open' | 'all'>('open')

  const load = useCallback(async () => {
    const { list: rows, error: err } = await fetchCareMissions()
    setList(rows)
    setError(err || '')
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const visible = filter === 'all'
    ? list
    : list.filter((m) => !['completed', 'cancelled', 'refused'].includes(m.status))

  const changeStatus = async (id: string, status: PartnerMissionStatus) => {
    const { error: err } = await updateMissionStatus(id, status, 'Admin')
    if (err) setError(err)
    else await load()
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">Prises en charge partenaires</h2>
          <p className="text-sm text-slate-600">
            Créez une demande, proposez-la à un partenaire et suivez chaque statut. L’historique indique qui a déclenché la mission.
          </p>
        </div>
        <Button type="button" icon={Plus} onClick={() => setOpen((v) => !v)}>
          {open ? 'Fermer' : 'Créer une mission'}
        </Button>
      </div>

      {open && (
        <Card padding="lg">
          <CareMissionForm
            role="admin"
            onCreated={() => {
              setOpen(false)
              void load()
            }}
          />
        </Card>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2">
        {(['open', 'all'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${filter === key ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            {key === 'open' ? 'En cours' : 'Historique complet'}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto border border-slate-100 rounded-xl">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50">
              <th className="text-left py-3 px-3 font-semibold text-slate-600">Mission</th>
              <th className="text-left py-3 px-3 font-semibold text-slate-600">Déclenchée par</th>
              <th className="text-left py-3 px-3 font-semibold text-slate-600">Statut</th>
              <th className="text-left py-3 px-3 font-semibold text-slate-600">Date</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-slate-500">Aucune prise en charge.</td>
              </tr>
            ) : visible.map((m) => (
              <tr key={m.id} className="border-b border-slate-50 align-top">
                <td className="py-3 px-3 space-y-1">
                  <p className="font-medium text-slate-900">{m.motif || 'Sans motif'}</p>
                  <p className="text-slate-600">
                    {m.ownerLabel || 'Propriétaire non nommé'} · {m.animalsLabel || 'animaux non précisés'}
                  </p>
                  <p className="text-slate-500">
                    {m.locationText || 'Lieu —'} · {careUrgencyLabel(m.urgency)} · {careProfessionLabel(m.professionalType)}
                    {m.durationLabel ? ` · ${m.durationLabel}` : ''}
                  </p>
                  {m.extraNotes && <p className="text-xs text-slate-500 whitespace-pre-wrap">{m.extraNotes}</p>}
                </td>
                <td className="py-3 px-3 text-slate-600">
                  <p>{m.triggeredByLabel || '—'}</p>
                  <p className="text-xs text-slate-400">{m.triggeredByRole === 'pro' ? 'Secours' : m.triggeredByRole === 'admin' ? 'Admin' : m.triggeredByRole}</p>
                  {m.statusLog.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-slate-500">
                      {m.statusLog.map((entry, i) => (
                        <li key={`${entry.at}-${i}`}>
                          {new Date(entry.at).toLocaleString('fr-FR')} — {careStatusLabel(entry.to)}
                          {entry.by ? ` · ${entry.by}` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="py-3 px-3 space-y-2">
                  <Badge>{careStatusLabel(m.status)}</Badge>
                  <select
                    className="block w-full max-w-[220px] px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                    value={m.status}
                    onChange={(e) => void changeStatus(m.id, e.target.value as PartnerMissionStatus)}
                  >
                    {CARE_STATUS_OPTIONS.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                  {m.scheduledAt ? new Date(m.scheduledAt).toLocaleString('fr-FR') : formatDate(m.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
