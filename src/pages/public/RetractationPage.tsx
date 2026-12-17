import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Send } from 'lucide-react'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useApp } from '@/contexts/AppContext'
import { apiUrl } from '@/lib/platform'
import { getSupabaseSafe } from '@/lib/supabase/client'
import { isWithinRetractationPeriod, formatRetractationDeadline } from '@/lib/legal/retractation'

type Props = { embedded?: boolean }

/**
 * Parcours de rétractation en ligne (site + app).
 * Distinct de la résiliation d'abonnement (fin de période / portail Stripe).
 */
export function RetractationFlow({ embedded }: Props) {
  const { currentUser, subscription } = useApp()
  const [contractChoice, setContractChoice] = useState<'monthly' | 'yearly' | 'shop'>('monthly')
  const [orderNumber, setOrderNumber] = useState('')
  const [email, setEmail] = useState(currentUser?.email || '')
  const [name, setName] = useState(currentUser ? `${currentUser.firstName} ${currentUser.lastName}`.trim() : '')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ reference: string; requestedAt: string } | null>(null)
  const [error, setError] = useState('')

  const subStart = subscription?.startDate
  const inWindow = subStart ? isWithinRetractationPeriod(subStart) : true
  const deadlineLabel = subStart ? formatRetractationDeadline(subStart) : null

  const submit = async () => {
    if (!confirm) {
      setError('Veuillez confirmer expressément votre demande.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      const sb = getSupabaseSafe()
      if (sb) {
        const { data: { session } } = await sb.auth.getSession()
        if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
      }
      const contractType =
        contractChoice === 'yearly' ? 'subscription_yearly'
          : contractChoice === 'monthly' ? 'subscription_monthly'
            : 'shop_order'
      const contractLabel =
        contractChoice === 'yearly' ? 'Abonnement annuel SecurPats (49,90 €)'
          : contractChoice === 'monthly' ? 'Abonnement mensuel SecurPats (4,99 €)'
            : `Commande boutique${orderNumber ? ` n° ${orderNumber}` : ''}`

      const res = await fetch(apiUrl('/api/retractation'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          scope: 'request',
          userId: currentUser?.id,
          email: currentUser?.email || email,
          confirmationEmail: email,
          consumerName: name,
          contractType,
          contractLabel,
          orderNumber: orderNumber || undefined,
          subscriptionId: subscription?.id,
          confirm: true,
          source: embedded ? 'owner_space' : 'public',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Envoi impossible')
      setResult({ reference: data.reference, requestedAt: data.requestedAt })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-2">
        <p>
          Cette démarche concerne uniquement le <strong>droit de rétractation</strong> (délai légal de 14 jours).
          Elle ne remplace pas la <strong>résiliation</strong> d&apos;un abonnement à la fin d&apos;une période
          (portail Stripe / « Gérer mon abonnement »).
        </p>
        {deadlineLabel && (
          <p>
            Date limite indicative pour votre abonnement actuel : <strong>{deadlineLabel}</strong>
            {!inWindow && ' (délai éventuellement dépassé — la demande sera examinée).'}
          </p>
        )}
        <p>
          Formulaire type :{' '}
          <Link to="/formulaire-retractation" className="text-brand-700 underline">télécharger / remplir</Link>
          {' · '}
          <Link to="/cgv" className="text-brand-700 underline">CGV — article Droit de rétractation</Link>
        </p>
      </div>

      {result ? (
        <Card className="bg-emerald-50 border-emerald-200 space-y-2" role="status">
          <p className="font-semibold text-emerald-900">Demande enregistrée</p>
          <p className="text-sm text-emerald-800">
            Référence : <strong>{result.reference}</strong><br />
            Reçue le : {new Date(result.requestedAt).toLocaleString('fr-FR')}<br />
            Un accusé de réception a été envoyé à <strong>{email}</strong>.
          </p>
        </Card>
      ) : (
        <Card className="space-y-4">
          <fieldset>
            <legend className="text-sm font-semibold text-slate-900 mb-2">Contrat concerné</legend>
            <div className="space-y-2">
              {(
                [
                  ['monthly', 'Abonnement mensuel (4,99 €)'],
                  ['yearly', 'Abonnement annuel (49,90 €)'],
                  ['shop', 'Commande boutique / produit physique'],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                  <input
                    type="radio"
                    name="contract"
                    value={value}
                    checked={contractChoice === value}
                    onChange={() => setContractChoice(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {contractChoice === 'shop' && (
            <label className="block text-sm font-medium text-slate-800">
              Numéro de commande (si connu)
              <input
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
              />
            </label>
          )}

          <label className="block text-sm font-medium text-slate-800">
            Nom
            <input className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-800">
            E-mail pour l’accusé de réception
            <input type="email" required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>

          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input type="checkbox" className="mt-1" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
            <span>
              Je confirme expressément ma demande de rétractation pour le contrat sélectionné, sans obligation
              de motiver ma décision.
            </span>
          </label>

          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

          <Button type="button" icon={Send} disabled={busy || !email} onClick={() => void submit()}>
            {busy ? 'Envoi…' : 'Se rétracter du contrat'}
          </Button>
        </Card>
      )}
    </div>
  )
}

export default function RetractationPage() {
  return (
    <PublicLayout>
      <section className="py-10 sm:py-16">
        <div className="max-w-3xl mx-auto px-4 space-y-4">
          <h1 className="text-3xl font-bold text-slate-900">Se rétracter du contrat</h1>
          <p className="text-slate-600">
            Exercice gratuit du droit de rétractation prévu par le Code de la consommation.
          </p>
          <RetractationFlow />
        </div>
      </section>
    </PublicLayout>
  )
}

export function OwnerRetractationPage() {
  return (
    <DashboardLayout variant="owner" title="Mon abonnement et mes commandes">
      <div className="space-y-6 max-w-3xl">
        <div className="flex flex-wrap gap-3">
          <Link to="/app/abonnement">
            <Button variant="outline">Gérer / résilier l’abonnement</Button>
          </Link>
          <Link to="/formulaire-retractation">
            <Button variant="ghost" icon={FileText}>Formulaire type PDF</Button>
          </Link>
        </div>
        <h2 className="text-lg font-bold text-slate-900">Se rétracter du contrat</h2>
        <RetractationFlow embedded />
      </div>
    </DashboardLayout>
  )
}
