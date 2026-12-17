import { Check, Star, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card, Badge } from '@/components/ui/Card'
import { useI18n } from '@/i18n/LanguageContext'
import { PETSITTER_VIP_PLAN } from '@/lib/stripe/petsitter-vip'

export default function PetSitterSubscriptionPage() {
  const { t } = useI18n()

  return (
    <DashboardLayout variant="petsitter" title={t('petsitterSub.title')}>
      <div className="space-y-8 max-w-2xl">
        <Card className="bg-emerald-50 border-emerald-200 !p-4">
          <p className="font-semibold text-emerald-900">{t('petsitterSub.become')}</p>
          <p className="text-sm text-emerald-800 mt-1">
            {t('petsitterSub.freeIncluded')}
          </p>
        </Card>

        <Card padding="lg" className="border-2 border-emerald-500 relative">
          <span className="absolute -top-3 left-4 px-3 py-0.5 bg-emerald-600 text-white text-xs font-bold rounded-full flex items-center gap-1">
            <Star className="w-3 h-3" /> 100 % GRATUIT
          </span>
          <h3 className="text-lg font-bold text-slate-900 mt-1">{PETSITTER_VIP_PLAN.name}</h3>
          <p className="text-4xl font-extrabold text-emerald-600 mt-2">Gratuit</p>
          <p className="text-sm font-semibold text-emerald-700 mt-1">{PETSITTER_VIP_PLAN.description}</p>
          <div className="mt-3">
            <Badge variant="success">{t('petsitterSub.vipActive')}</Badge>
          </div>
          <ul className="mt-4 space-y-2">
            {[
              'Accès complet à l’espace pet-sitter',
              'Réception des missions d’urgence',
              'Profil vérifié visible par les propriétaires',
              'Gestion des disponibilités',
              'Aucun abonnement à payer',
            ].map(f => (
              <li key={f} className="flex items-center gap-2 text-sm text-slate-600">
                <Check className="w-4 h-4 text-emerald-600" />
                {f}
              </li>
            ))}
          </ul>
          <Link to="/pet-sitter" className="block mt-6">
            <Button className="w-full" variant="blue" icon={Shield}>
              Retour à mon espace
            </Button>
          </Link>
        </Card>
      </div>
    </DashboardLayout>
  )
}
