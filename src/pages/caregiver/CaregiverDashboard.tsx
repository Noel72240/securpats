import { Link } from 'react-router-dom'
import { Calendar, MapPin, Settings, Heart } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useApp } from '@/contexts/AppContext'
import { useI18n } from '@/i18n/LanguageContext'
import { departmentLabel } from '@/lib/geo/french-departments'
import { CAREGIVER_SPACES } from '@/lib/caregiver/spaces'
import type { CaregiverKind } from '@/types'

export default function CaregiverDashboard({ kind: kindProp }: { kind?: CaregiverKind } = {}) {
  const { currentUser, caregiverProfile } = useApp()
  const { t, locale } = useI18n()
  const kind: CaregiverKind = kindProp
    || caregiverProfile?.kind
    || 'foster_family'
  const space = CAREGIVER_SPACES[kind === 'both' ? 'foster_family' : kind === 'volunteer' ? 'foster_family' : kind]
  const prefix = 'fosterDash'

  return (
    <DashboardLayout variant="foster" title={t(`${prefix}.title` as 'fosterDash.title')}>
      <div className="max-w-3xl space-y-6">
        <Card className="!p-6 border-2 border-teal-200 bg-gradient-to-br from-teal-50 to-white">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-white bg-teal-600">
              <Heart className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {t(`${prefix}.welcome` as 'fosterDash.welcome', { name: currentUser?.firstName || '' })}
              </h2>
              <p className="text-sm text-slate-600 mt-1">{t(`${prefix}.intro` as 'fosterDash.intro')}</p>
              {caregiverProfile?.verified ? (
                <p className="text-xs font-semibold text-teal-700 mt-2">✓ Profil vérifié par SécurPats</p>
              ) : (
                <p className="text-xs text-amber-700 mt-2">En attente de validation des documents</p>
              )}
              {caregiverProfile?.verified ? (
                <p className="text-sm text-slate-600 mt-3">
                  Votre profil est prêt. SécurPats vous contactera par email lorsqu’une mission près de chez vous
                  correspond à vos disponibilités. Aucune action urgente requise.
                </p>
              ) : (
                <p className="text-sm text-slate-600 mt-3">
                  Déposez et finalisez vos documents si besoin, puis attendez la validation. Ensuite, maintenez vos
                  disponibilités à jour — on vous prévient dès qu’il y a une demande.
                </p>
              )}
              <ul className="text-sm text-slate-600 list-disc pl-5 space-y-1 mt-2">
                <li>Gardez vos disponibilités à jour</li>
                <li>Surveillez vos emails</li>
                <li>La boutique et le profil restent accessibles via le menu Plus</li>
              </ul>
            </div>
          </div>
        </Card>

        <div className="grid sm:grid-cols-2 gap-4">
          <Card className="!p-5 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <MapPin className="w-4 h-4 text-slate-400" />
              {t(`${prefix}.location` as 'fosterDash.location')}
            </div>
            <p className="text-sm text-slate-700">
              {departmentLabel(caregiverProfile?.departmentCode, locale) || t(`${prefix}.noDepartment` as 'fosterDash.noDepartment')}
            </p>
            {caregiverProfile?.serviceArea && (
              <p className="text-sm text-slate-500">{caregiverProfile.serviceArea}</p>
            )}
            <Link to={`${space.basePath}/disponibilites`}>
              <Button size="sm" variant="outline" icon={Calendar}>{t(`${prefix}.editAvail` as 'fosterDash.editAvail')}</Button>
            </Link>
          </Card>

          <Card className="!p-5 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Settings className="w-4 h-4 text-slate-400" />
              {t(`${prefix}.profile` as 'fosterDash.profile')}
            </div>
            <p className="text-sm text-slate-600 line-clamp-3">
              {caregiverProfile?.bio || t(`${prefix}.noBio` as 'fosterDash.noBio')}
            </p>
            <Link to={`${space.basePath}/profil`}>
              <Button size="sm" variant="outline" icon={Settings}>{t(`${prefix}.editProfile` as 'fosterDash.editProfile')}</Button>
            </Link>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
