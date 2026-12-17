import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, Loader2 } from 'lucide-react'
import { ProSecoursShell } from '@/components/pro/ProSecoursShell'
import { Card } from '@/components/ui/Card'
import { CareMissionForm } from '@/components/missions/CareMissionForm'
import { useApp } from '@/contexts/AppContext'
import { canCurrentUserProposeAnimalMission } from '@/lib/pro/services'

/**
 * Proposition de mission animalière (retours Johanna).
 * Activable par organisation — ne crée pas d’engagement financier.
 */
export default function ProProposeMissionPage() {
  const { currentUser } = useApp()
  const isAdmin = currentUser?.role === 'admin'
  const [allowed, setAllowed] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    void canCurrentUserProposeAnimalMission(Boolean(isAdmin)).then((access) => {
      if (cancelled) return
      setAllowed(access.allowed)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  return (
    <ProSecoursShell>
      <div className="max-w-xl mx-auto space-y-4 px-4 py-6 text-white">
        <div className="flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-white/80" />
          <h1 className="text-xl font-bold">Proposer une mission animalière</h1>
        </div>
        <p className="text-sm text-white/75">
          Demande de prise en charge lorsqu’aucun référent n’est disponible. La coordination reçoit
          une notification. Ni SecurPats ni les secours n’engagent le paiement du professionnel.
        </p>

        {loading ? (
          <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        ) : !allowed ? (
          <div className="rounded-2xl border border-amber-300/40 bg-amber-500/20 p-4 text-amber-50 space-y-2">
            <p className="text-sm">
              Votre organisation n’est pas habilitée à créer une mission. L’activation se fait par
              l’administrateur SécurPats (SDIS et gendarmerie sont habilités).
            </p>
            <Link to="/pro" className="text-sm underline text-white">
              Retour tableau de bord
            </Link>
          </div>
        ) : (
          <Card padding="lg" className="bg-white text-slate-900">
            <CareMissionForm role="pro" />
          </Card>
        )}
      </div>
    </ProSecoursShell>
  )
}
