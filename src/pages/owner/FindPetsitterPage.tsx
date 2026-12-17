import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { VerifiedPetsittersDirectory } from '@/components/petsitter/VerifiedPetsittersDirectory'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useI18n } from '@/i18n/LanguageContext'

export default function FindPetsitterPage() {
  const { t } = useI18n()

  return (
    <DashboardLayout variant="owner" title={t('ownerFind.title')}>
      <div className="max-w-3xl space-y-6">
        <Card className="!p-5 border-2 border-red-200 bg-gradient-to-br from-red-50 to-orange-50">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-red-500/30">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900">{t('ownerFind.header')}</h2>
              <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                {t('ownerFind.headerDesc')}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to="/app/urgence">
                  <Button size="sm" className="!bg-red-600 hover:!bg-red-700" icon={AlertTriangle}>
                    {t('ownerFind.declare')}
                  </Button>
                </Link>
                <Link to="/app">
                  <Button size="sm" variant="outline" icon={ArrowLeft}>
                    {t('ownerFind.dashboard')}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>

        <VerifiedPetsittersDirectory />
      </div>
    </DashboardLayout>
  )
}
