import { useCallback, useEffect, useState } from 'react'
import { Briefcase } from 'lucide-react'
import { Badge, Card, EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import {
  claimCareMission,
  fetchVisibleCareMissions,
  hideCareMissionLocally,
  isOpenCareProposal,
  updateCareMissionAsAssignee,
} from '@/lib/partner/care-mission-claim'
import { careProfessionLabel, careStatusLabel, careUrgencyLabel } from '@/lib/partner/care-missions'
import type { AnimalPartnerMission, PartnerMissionStatus } from '@/lib/partner/types'
import { MissionDossierPanel } from '@/components/missions/MissionDossierPanel'

export function PetSitterCareMissions({
  canManage,
  onChanged,
}: {
  canManage: boolean
  onChanged?: (list: AnimalPartnerMission[]) => void
}) {
  const [missions, setMissions] = useState<AnimalPartnerMission[]>([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetchVisibleCareMissions()
    setMissions(res.list)
    setError(res.error || '')
    onChanged?.(res.list)
  }, [onChanged])

  useEffect(() => {
    void load()
  }, [load])

  const replace = (mission: AnimalPartnerMission | null) => {
    if (!mission) {
      void load()
      return
    }
    setMissions((prev) => {
      const next = prev.some((m) => m.id === mission.id)
        ? prev.map((m) => (m.id === mission.id ? mission : m))
        : [mission, ...prev]
      onChanged?.(next)
      return next
    })
  }

  const accept = async (id: string) => {
    setBusyId(id)
    setError('')
    const res = await claimCareMission(id)
    setBusyId(null)
    if (res.error) setError(res.error)
    else replace(res.mission)
  }

  const decline = async (mission: AnimalPartnerMission) => {
    setError('')
    if (!mission.partnerId && mission.status === 'pending') {
      hideCareMissionLocally(mission.id)
      setMissions((prev) => {
        const next = prev.filter((m) => m.id !== mission.id)
        onChanged?.(next)
        return next
      })
      return
    }
    setBusyId(mission.id)
    const res = await updateCareMissionAsAssignee(mission.id, 'refused')
    setBusyId(null)
    if (res.error) setError(res.error)
    else replace(res.mission)
  }

  const advance = async (id: string, status: PartnerMissionStatus) => {
    setBusyId(id)
    setError('')
    const res = await updateCareMissionAsAssignee(id, status)
    setBusyId(null)
    if (res.error) setError(res.error)
    else replace(res.mission)
  }

  const open = missions.filter(isOpenCareProposal)
  const mine = missions.filter((m) => !isOpenCareProposal(m))

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Missions de prise en charge</h2>
        <p className="text-sm text-slate-500">
          Demandes ouvertes aux pet-sitters. Les coordonnées complètes sont communiquées après acceptation.
        </p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {missions.length === 0 ? (
        <Card>
          <EmptyState
            icon={Briefcase}
            title="Aucune mission pour le moment"
            description="Les nouvelles demandes de garde ou d’urgence apparaîtront ici dès qu’elles seront ouvertes aux pet-sitters."
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {[...open, ...mine].map((m) => (
            <li key={m.id}>
              <Card className="!p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap gap-2 mb-1">
                      <Badge>{careStatusLabel(m.status)}</Badge>
                      <Badge variant={m.urgency === 'high' || m.urgency === 'critical' ? 'danger' : 'info'}>
                        {careUrgencyLabel(String(m.urgency))}
                      </Badge>
                    </div>
                    <p className="font-semibold text-slate-900">{m.animalsLabel || 'Animal'} — {m.motif || 'Prise en charge'}</p>
                    <p className="text-sm text-slate-600">
                      {[
                        m.ownerLabel,
                        ['accepted', 'in_progress', 'animal_secured', 'completed'].includes(m.status) ? m.locationText : '',
                        m.durationLabel,
                        careProfessionLabel(m.professionalType),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {m.extraNotes && !['accepted', 'in_progress', 'animal_secured', 'completed'].includes(m.status) ? null : m.extraNotes ? (
                      <p className="text-sm text-slate-500 mt-1">{m.extraNotes}</p>
                    ) : null}
                    <div className="mt-2">
                      <MissionDossierPanel
                        kind="care"
                        missionId={m.id}
                        unlocked={['accepted', 'in_progress', 'animal_secured', 'completed'].includes(m.status)}
                      />
                    </div>
                  </div>
                </div>
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    {isOpenCareProposal(m) && (
                      <>
                        <Button size="sm" disabled={busyId === m.id} onClick={() => void accept(m.id)}>
                          Accepter
                        </Button>
                        <Button size="sm" variant="outline" disabled={busyId === m.id} onClick={() => void decline(m)}>
                          Refuser
                        </Button>
                      </>
                    )}
                    {m.status === 'accepted' && (
                      <Button size="sm" disabled={busyId === m.id} onClick={() => void advance(m.id, 'in_progress')}>
                        Démarrer
                      </Button>
                    )}
                    {m.status === 'in_progress' && (
                      <Button size="sm" disabled={busyId === m.id} onClick={() => void advance(m.id, 'animal_secured')}>
                        Animal sécurisé
                      </Button>
                    )}
                    {m.status === 'animal_secured' && (
                      <Button size="sm" disabled={busyId === m.id} onClick={() => void advance(m.id, 'completed')}>
                        Terminer
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
