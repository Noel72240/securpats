import { useState, useEffect, useRef } from 'react'
import { CreditCard, Check, Star, Receipt, Shield, ExternalLink, Loader2, AlertCircle, Package } from 'lucide-react'
import { useSearchParams, Link } from 'react-router-dom'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card, Badge, CardHeader, EmptyState } from '@/components/ui/Card'
import { useApp, useHasActiveSubscription } from '@/contexts/AppContext'
import { SUBSCRIPTION_PLANS, type OwnerSubscriptionPlan } from '@/lib/stripe/plans'
import { createSubscriptionCheckout, openCustomerPortal, isStripeConfigured, reconcileSubscriptionAccess } from '@/lib/stripe/client'
import { arePaymentsBlocked } from '@/lib/maintenance'
import { formatDate } from '@/lib/utils'
import { useI18n } from '@/i18n/LanguageContext'
import {
  formatKitPrice,
  KIT_PRICE_WITH_MONTHLY,
  KIT_PRICE_WITH_YEARLY,
  KIT_WHY_COPY,
  SECURPATS_KIT_ITEMS,
  SUBSCRIPTION_WHY_COPY,
} from '@/lib/kit/contents'
import {
  CGV_RETRACTATION_VERSION,
  EARLY_ACTIVATION_LABEL,
  formatRetractationDeadline,
  scheduledActivationAt,
} from '@/lib/legal/retractation'
import { LEGAL_VERSION } from '@/lib/legal/constants'

export default function SubscriptionPage() {
  const { t } = useI18n()
  const { subscription, invoices, currentUser, siteSettings } = useApp()
  const [searchParams] = useSearchParams()
  const canceled = searchParams.get('canceled')
  const [loading, setLoading] = useState<OwnerSubscriptionPlan | null>(null)
  const [error, setError] = useState('')
  const [kitAccepted, setKitAccepted] = useState(false)
  const [earlyActivation, setEarlyActivation] = useState(false)

  const stripeReady = isStripeConfigured()
  const hasAccess = useHasActiveSubscription()
  const paymentsBlocked = arePaymentsBlocked(siteSettings)
  const needsPayment = stripeReady && !hasAccess
  const reconciled = useRef(false)

  useEffect(() => {
    if (!currentUser || hasAccess || reconciled.current) return
    if (!invoices.some(i => i.status === 'paid')) return

    reconciled.current = true
    void reconcileSubscriptionAccess(currentUser.id).then(result => {
      if (result.activated) window.location.reload()
    })
  }, [currentUser, hasAccess, invoices])

  const handleSubscribe = async (plan: OwnerSubscriptionPlan) => {
    if (!currentUser) return
    if (paymentsBlocked) {
      setError('Les paiements sont temporairement suspendus. Réessayez ultérieurement.')
      return
    }
    if (!stripeReady) {
      setError('Stripe n\'est pas encore configuré. Ajoutez les clés dans votre fichier .env et déployez sur Vercel.')
      return
    }
    if (!kitAccepted) {
      setError('Le kit physique est obligatoire à l’inscription. Cochez la case puis commandez le kit.')
      return
    }
    setLoading(plan)
    setError('')
    // Mémorise l’obligation kit : après abo, redirection boutique kit
    try {
      sessionStorage.setItem('securpats_kit_required', '1')
    } catch {
      /* ignore */
    }
    const result = await createSubscriptionCheckout(plan, {
      userId: currentUser.id,
      email: currentUser.email,
      earlyActivation,
      cgvVersion: `${LEGAL_VERSION}/${CGV_RETRACTATION_VERSION}`,
    })
    if (result.error) {
      setError(result.error)
      setLoading(null)
    }
  }

  const activationPreview = scheduledActivationAt(new Date(), earlyActivation)
  const activationPreviewLabel = activationPreview.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const retractDeadlinePreview = formatRetractationDeadline(new Date())

  const handleManage = async () => {
    if (!subscription?.stripeCustomerId) {
      setError('Aucun compte Stripe associé. Contactez le support.')
      return
    }
    setError('')
    const result = await openCustomerPortal(subscription.stripeCustomerId)
    if (result.error) setError(result.error)
  }

  return (
    <DashboardLayout variant="owner" title={t('ownerSub.title')}>
      <div className="space-y-8 max-w-4xl">
        {paymentsBlocked && needsPayment && (
          <Card className="bg-orange-50 border-orange-200 !p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-orange-900">{t('ownerSub.paymentsBlocked')}</p>
              <p className="text-sm text-orange-800 mt-1">
                {siteSettings.maintenance.message || 'Le site est en maintenance. Les abonnements reprendront très bientôt.'}
              </p>
            </div>
          </Card>
        )}

        {needsPayment && (
          <Card className="bg-brand-50 border-brand-200 !p-4 space-y-3">
            <p className="font-semibold text-slate-900">{t('ownerSub.activate')}</p>
            <p className="text-sm text-slate-600">{SUBSCRIPTION_WHY_COPY}</p>
            <p className="text-sm text-slate-600">
              Choisissez une formule ci-dessous pour débloquer vos animaux, QR codes, documents et alertes urgence.
            </p>
          </Card>
        )}

        <Card className="border-slate-200 space-y-3">
          <div className="flex items-start gap-3">
            <Package className="w-6 h-6 text-brand-600 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h3 className="font-bold text-slate-900">Kit physique obligatoire (ajouté à l’abonnement)</h3>
              <p className="text-sm text-slate-600">{KIT_WHY_COPY}</p>
              <p className="text-sm font-semibold text-brand-800">
                Mensuel : + {formatKitPrice(KIT_PRICE_WITH_MONTHLY)} · Annuel : + {formatKitPrice(KIT_PRICE_WITH_YEARLY)}
              </p>
              <ul className="text-sm text-slate-700 space-y-1">
                {SECURPATS_KIT_ITEMS.map(item => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-brand-500 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              {!hasAccess && (
                <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={kitAccepted}
                    onChange={e => setKitAccepted(e.target.checked)}
                  />
                  <span>
                    Je m’engage à prendre le kit physique (frais fournisseurs) en plus de l’abonnement choisi.
                  </span>
                </label>
              )}
            </div>
          </div>
        </Card>

        {!hasAccess && (
          <Card className="border-slate-200 space-y-3">
            <h3 className="font-bold text-slate-900">Droit de rétractation &amp; activation</h3>
            <p className="text-sm text-slate-600">
              Vous disposez de 14 jours calendaires pour vous rétracter (voir{' '}
              <Link to="/cgv" className="text-brand-700 underline">CGV</Link>
              ). Date limite indicative : <strong>{retractDeadlinePreview}</strong>.
            </p>
            <p className="text-sm text-slate-800">
              Date d&apos;activation prévue avant paiement :{' '}
              <strong>{activationPreviewLabel}</strong>
              {earlyActivation
                ? ' (activation immédiate demandée — le droit de rétractation demeure).'
                : ' (à l’expiration du délai de rétractation).'}
            </p>
            <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1"
                checked={earlyActivation}
                onChange={(e) => setEarlyActivation(e.target.checked)}
              />
              <span>{EARLY_ACTIVATION_LABEL}</span>
            </label>
            <p className="text-xs text-slate-500">
              Consentement enregistré avec la version CGV {LEGAL_VERSION}/{CGV_RETRACTATION_VERSION} (date/heure serveur au paiement).
            </p>
            {(subscription || hasAccess) ? null : (
              <Link to="/app/retractation" className="text-sm text-brand-700 underline">
                Se rétracter du contrat
              </Link>
            )}
          </Card>
        )}

        {(subscription || hasAccess) && (
          <Card className="!p-4 flex flex-wrap gap-3 items-center justify-between">
            <p className="text-sm text-slate-700">
              Droit de rétractation (14 jours) — distinct de la résiliation en fin de période.
            </p>
            <Link to="/app/retractation">
              <Button size="sm" variant="outline">Se rétracter du contrat</Button>
            </Link>
          </Card>
        )}

        {canceled && (
          <Card className="bg-amber-50 border-amber-200 !p-4 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <p className="text-sm text-amber-800">{t('ownerSub.cancelled')}</p>
          </Card>
        )}

        {error && (
          <Card className="bg-red-50 border-red-200 !p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-800">{error}</p>
          </Card>
        )}

        {!stripeReady && (
          <Card className="bg-slate-50 border-slate-200">
            <div className="flex items-start gap-3">
              <Shield className="w-6 h-6 text-slate-500 flex-shrink-0" />
              <div>
                <p className="font-semibold text-slate-900">Paiement Stripe — configuration requise</p>
                <p className="text-sm text-slate-600 mt-1">
                  Les abonnements récurrents (4,99 €/mois ou 49,99 €/an) seront activés une fois Stripe connecté.
                  Consultez le fichier <code className="text-xs bg-slate-200 px-1 rounded">.env.example</code> et le README.
                </p>
              </div>
            </div>
          </Card>
        )}

        {subscription && subscription.ownerId === currentUser?.id && (
          <Card className="bg-brand-50 border-brand-100">
            <div className="flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">
                  {subscription.plan === 'yearly' ? t('ownerDash.planYearly') : t('ownerDash.planMonthly')} — {subscription.price.toFixed(2).replace('.', ',')} €
                </h3>
                <p className="text-sm text-slate-600 mt-1">Actif depuis le {formatDate(subscription.startDate)}</p>
                <p className="text-sm text-slate-600">
                  Prochain renouvellement : {formatDate(subscription.renewalDate)}
                  {subscription.autoRenew ? ' (automatique via Stripe)' : ' (résiliation programmée)'}
                </p>
              </div>
              <Badge variant={subscription.status === 'active' ? 'success' : 'warning'}>
                {subscription.status === 'active' ? t('commonApp.active') : subscription.status}
              </Badge>
            </div>
            {subscription.stripeCustomerId && stripeReady && (
              <div className="mt-4 pt-4 border-t border-brand-200">
                <Button variant="outline" size="sm" icon={ExternalLink} onClick={handleManage}>
                  {t('ownerSub.manage')}
                </Button>
              </div>
            )}
          </Card>
        )}

        {!subscription && hasAccess && (
          <Card className="bg-brand-50 border-brand-100">
            <div className="flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">{t('ownerSub.currentPlan')}</h3>
                <p className="text-sm text-slate-600 mt-1">Paiement confirmé via Stripe</p>
              </div>
              <Badge variant="success">{t('commonApp.active')}</Badge>
            </div>
          </Card>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          {(['monthly', 'yearly'] as const).map(plan => {
            const config = SUBSCRIPTION_PLANS[plan]
            const isCurrent = subscription?.plan === plan && subscription.status === 'active'
            const priceLabel = `${config.price.toFixed(2).replace('.', ',')} €${config.intervalLabel}`
            return (
              <Card key={plan} padding="lg" className={plan === 'yearly' ? 'border-2 border-brand-500 relative' : ''}>
                {plan === 'yearly' && (
                  <span className="absolute -top-3 left-4 px-3 py-0.5 bg-accent-500 text-white text-xs font-bold rounded-full flex items-center gap-1">
                    <Star className="w-3 h-3" /> {t('ownerSub.recommended')}
                  </span>
                )}
                <h3 className="text-lg font-bold text-slate-900">{config.name}</h3>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {config.price.toFixed(2).replace('.', ',')} €
                  <span className="text-sm font-normal text-slate-500">{config.intervalLabel}</span>
                </p>
                <p className="text-xs text-slate-500 mt-1">{config.description}</p>
                {plan === 'yearly' && (
                  <p className="text-sm text-brand-600 font-medium mt-2">
                    Économie de {SUBSCRIPTION_PLANS.yearly.savings!.toFixed(2).replace('.', ',')} €/an
                  </p>
                )}
                <ul className="mt-4 space-y-2">
                  {['Renouvellement automatique', 'Animaux illimités', '5 référents', 'QR Code & documents'].map(f => (
                    <li key={f} className="flex items-center gap-2 text-sm text-slate-600">
                      <Check className="w-4 h-4 text-brand-500" />{f}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full mt-6"
                  variant={plan === 'yearly' ? 'primary' : 'outline'}
                  icon={loading === plan ? Loader2 : CreditCard}
                  disabled={!!loading || isCurrent || !stripeReady || paymentsBlocked || (!hasAccess && !kitAccepted)}
                  onClick={() => handleSubscribe(plan)}
                >
                  {loading === plan
                    ? t('ownerSub.redirecting')
                    : paymentsBlocked && !isCurrent
                      ? t('ownerSub.paymentsSuspended')
                      : isCurrent
                        ? t('ownerSub.currentPlan')
                        : t('ownerSub.subscribe', { price: priceLabel })}
                </Button>
              </Card>
            )
          })}
        </div>

        <Card className="bg-blue-50 border-blue-200 !p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="font-semibold text-slate-900">{t('ownerSub.areYouPetsitter')}</p>
              <p className="text-sm text-slate-600 mt-1">
                {t('ownerSub.petsitterHint')}
              </p>
            </div>
            <Link to="/pet-sitter/connexion" className="flex-shrink-0">
              <Button variant="blue">
                {t('ownerSub.petsitterLogin')}
              </Button>
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('ownerSub.history')} subtitle="Factures et transactions Stripe" />
          {invoices.length === 0 ? (
            <EmptyState icon={Receipt} title={t('ownerSub.noPayments')} description="Vos factures apparaîtront ici après votre premier abonnement." />
          ) : (
            <div className="space-y-2">
              {invoices.map(inv => (
                <div key={inv.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50">
                  <div className="flex items-center gap-3">
                    <Receipt className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{inv.amount.toFixed(2).replace('.', ',')} € — {inv.plan === 'yearly' ? 'Annuel' : 'Mensuel'}</p>
                      <p className="text-xs text-slate-500">{formatDate(inv.date)}</p>
                    </div>
                  </div>
                  <Badge variant={inv.status === 'paid' ? 'success' : 'warning'}>{inv.status === 'paid' ? t('ownerSub.paid') : inv.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  )
}
