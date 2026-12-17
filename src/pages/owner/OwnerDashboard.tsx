import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Dog, Users, FileText, CreditCard, ArrowRight, Trash2, Briefcase, Shield, AlertTriangle, Handshake, Package, ScrollText, HeartHandshake } from 'lucide-react'
import { COMMERCIAL_MESSAGE } from '@/lib/protection/types'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { StatCard, Card, CardHeader, Badge } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useOwnerPets, useOwnerReferents, useOwnerDocuments, useOwnerActivities, useOwnerMissions, useApp } from '@/contexts/AppContext'
import {
  formatKitPrice,
  KIT_PRICE_WITH_MONTHLY,
  KIT_PRICE_WITH_YEARLY,
  KIT_PRODUCT_PATH,
} from '@/lib/kit/contents'
import { formatDateTime } from '@/lib/utils'
import { useI18n } from '@/i18n/LanguageContext'

export default function OwnerDashboard() {
  const { t, locale } = useI18n()
  const pets = useOwnerPets()
  const referents = useOwnerReferents()
  const documents = useOwnerDocuments()
  const activities = useOwnerActivities()
  const missions = useOwnerMissions()
  const { subscription, deleteActivity } = useApp()
  const [activityBusyId, setActivityBusyId] = useState<string | null>(null)
  const pendingMissions = missions.filter(m => m.status === 'pending').length
  const dateLocale = locale === 'en' ? 'en-GB' : 'fr-FR'

  return (
    <DashboardLayout variant="owner" title={t('ownerDash.title')}>
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">{t('ownerDash.hello')}</h2>
          <p className="text-slate-600">{t('ownerDash.subtitle')}</p>
        </div>

        <Card padding="lg" className="border border-teal-200 bg-teal-50/70 space-y-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Anticiper l’avenir de mon animal</p>
            <p className="text-sm text-slate-700 mt-1 leading-relaxed">{COMMERCIAL_MESSAGE}</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <Link to="/app/anticiper" className="flex items-center gap-2 rounded-xl bg-white border border-teal-100 px-3 py-2.5 text-sm font-medium text-slate-800 hover:border-teal-300 sm:col-span-2">
              <HeartHandshake className="w-4 h-4 text-teal-700" />
              Ouvrir mon plan de protection
            </Link>
            <Link to="/app/animaux" className="flex items-center gap-2 rounded-xl bg-white border border-emerald-100 px-3 py-2.5 text-sm font-medium text-slate-800 hover:border-emerald-300">
              <Dog className="w-4 h-4 text-emerald-700" />
              Animaux — nouvelles espèces
            </Link>
            <Link to="/app/directives" className="flex items-center gap-2 rounded-xl bg-white border border-emerald-100 px-3 py-2.5 text-sm font-medium text-slate-800 hover:border-emerald-300">
              <ScrollText className="w-4 h-4 text-emerald-700" />
              Volontés anticipées
            </Link>
            <Link to="/app/garde-partenaire" className="flex items-center gap-2 rounded-xl bg-white border border-emerald-100 px-3 py-2.5 text-sm font-medium text-slate-800 hover:border-emerald-300">
              <Handshake className="w-4 h-4 text-emerald-700" />
              Garde partenaire + payeur
            </Link>
            <Link to={KIT_PRODUCT_PATH} className="flex items-center gap-2 rounded-xl bg-white border border-emerald-100 px-3 py-2.5 text-sm font-medium text-slate-800 hover:border-emerald-300">
              <Package className="w-4 h-4 text-emerald-700" />
              Kit dès {formatKitPrice(KIT_PRICE_WITH_YEARLY)} / {formatKitPrice(KIT_PRICE_WITH_MONTHLY)}
            </Link>
            <Link to="/boutique?category=kits-securpats" className="flex items-center gap-2 rounded-xl bg-white border border-emerald-100 px-3 py-2.5 text-sm font-medium text-slate-800 hover:border-emerald-300 sm:col-span-2">
              <Package className="w-4 h-4 text-emerald-700" />
              Commander des accessoires supplémentaires
            </Link>
          </div>
        </Card>

        <div className="space-y-3">
          <Link
            to="/app/urgence"
            className="block rounded-2xl border-2 border-red-300 bg-gradient-to-r from-red-600 to-orange-500 p-5 sm:p-6 text-white shadow-lg shadow-red-500/25 hover:shadow-xl hover:scale-[1.01] transition-all"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {t('ownerDash.emergencyLabel')}
                </p>
                <h3 className="text-xl sm:text-2xl font-bold mt-0.5">{t('ownerDash.sosNow')}</h3>
                <p className="text-sm text-white/90 mt-1">
                  {t('ownerDash.sosDesc')}
                </p>
              </div>
              <span className="inline-flex items-center justify-center gap-2 self-start sm:self-center px-4 py-2.5 rounded-xl bg-white text-red-700 font-bold text-sm shrink-0">
                {t('ownerDash.sosCta')}
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </Link>
          <Link
            to="/app/pet-sitters"
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-800 hover:border-orange-300 hover:bg-orange-50/50 transition-colors"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Shield className="w-4 h-4 text-orange-600" />
              {t('ownerDash.findNow')}
            </span>
            <span className="text-xs font-medium text-orange-700">{t('ownerDash.seeDirectory')} →</span>
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Dog} label={t('ownerDash.pets')} value={pets.length} />
          <StatCard icon={Users} label={t('ownerDash.referents')} value={referents.length} color="blue" />
          <StatCard icon={FileText} label={t('ownerDash.documents')} value={documents.length} color="purple" />
          <StatCard
            icon={CreditCard}
            label={t('ownerDash.subscription')}
            value={subscription?.status === 'active' ? t('commonApp.active') : t('commonApp.inactive')}
            color="accent"
          />
        </div>

        {subscription && (
          <Card className="bg-brand-50 border-brand-100">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">
                  {subscription.plan === 'yearly' ? t('ownerDash.planYearly') : t('ownerDash.planMonthly')}
                </p>
                <p className="text-sm text-slate-600">
                  {t('ownerDash.renewalOn', {
                    date: new Date(subscription.renewalDate).toLocaleDateString(dateLocale),
                  })}
                  {subscription.autoRenew && t('ownerDash.autoRenew')}
                </p>
              </div>
              <Badge variant={subscription.status === 'active' ? 'success' : 'warning'}>
                {subscription.status === 'active' ? t('commonApp.active') : subscription.status}
              </Badge>
            </div>
          </Card>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader title={t('ownerDash.myPets')} action={
              <Link to="/app/animaux"><Button variant="ghost" size="sm" icon={ArrowRight}>{t('ownerDash.seeAll')}</Button></Link>
            } />
            {pets.length === 0 ? (
              <p className="text-slate-500 text-sm">{t('ownerDash.noPets')}</p>
            ) : (
              <div className="space-y-3">
                {pets.slice(0, 3).map(pet => (
                  <Link key={pet.id} to={`/app/animaux/${pet.id}`} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                    {pet.photo ? (
                      <img src={pet.photo} alt={pet.name} className="w-10 h-10 rounded-full object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-brand-100 flex items-center justify-center">
                        <Dog className="w-5 h-5 text-brand-600" />
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{pet.name}</p>
                      <p className="text-xs text-slate-500">{pet.species} — {pet.breed}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title={t('ownerDash.recentActivity')}
              action={
                pendingMissions > 0 ? (
                  <Link to="/app/missions" className="text-xs font-medium text-brand-600 hover:underline">
                    {pendingMissions} urgence{pendingMissions > 1 ? 's' : ''} en cours
                  </Link>
                ) : (
                  <Link to="/app/missions"><Briefcase className="w-5 h-5 text-slate-400" /></Link>
                )
              }
            />
            <div className="space-y-3">
              {activities.slice(0, 5).map(act => (
                <div key={act.id} className="flex items-start gap-3 text-sm group">
                  <div className="w-2 h-2 rounded-full bg-brand-400 mt-1.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-700">{act.message}</p>
                    <p className="text-xs text-slate-400">{formatDateTime(act.date)}</p>
                  </div>
                  <button
                    type="button"
                    title={t('ownerDash.removeHistory')}
                    disabled={activityBusyId === act.id}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition-opacity"
                    onClick={async () => {
                      if (!window.confirm(t('ownerDash.removeHistory'))) return
                      setActivityBusyId(act.id)
                      await deleteActivity(act.id)
                      setActivityBusyId(null)
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            {pendingMissions > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100">
                <Link to="/app/missions">
                  <Button variant="ghost" size="sm" icon={Briefcase}>{t('ownerDash.manageMissions')}</Button>
                </Link>
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
