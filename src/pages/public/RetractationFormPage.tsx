import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Send } from 'lucide-react'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useLegalInfo } from '@/lib/legal/useLegalInfo'
import { useApp } from '@/contexts/AppContext'
import { apiUrl } from '@/lib/platform'
import { getSupabaseSafe } from '@/lib/supabase/client'

/** Formulaire type de rétractation (modèle réglementaire) + envoi en ligne optionnel. */
export default function RetractationFormPage() {
  const l = useLegalInfo()
  const { currentUser } = useApp()
  const [product, setProduct] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const [orderedOn, setOrderedOn] = useState('')
  const [name, setName] = useState(currentUser ? `${currentUser.firstName} ${currentUser.lastName}`.trim() : '')
  const [address, setAddress] = useState(currentUser?.address || '')
  const [email, setEmail] = useState(currentUser?.email || '')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const letter = useMemo(() => {
    return [
      `À l'attention de ${l.directorName !== '[Directeur de publication à compléter]' ? l.directorName : 'Johanna Hayer'}, entrepreneur individuel, Welfare Coach – SecurPats.`,
      '',
      `Adresse postale : ${l.fullAddress}`,
      `Adresse électronique : ${l.contactEmail}`,
      '',
      'Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ou la prestation de services ci-dessous :',
      '',
      `Abonnement ou produit concerné : ${product || '………………'}`,
      `Numéro de commande : ${orderNumber || '………………'}`,
      `Commandé le / reçu le : ${orderedOn || '………………'}`,
      '',
      `Nom du consommateur : ${name || '………………'}`,
      `Adresse du consommateur : ${address || '………………'}`,
      '',
      `Date : ${date || '………………'}`,
      '',
      'Signature (uniquement en cas d’envoi papier) :',
      '',
      '……………………………………',
    ].join('\n')
  }, [l, product, orderNumber, orderedOn, name, address, date])

  const downloadPdf = () => {
    const w = window.open('', '_blank', 'noopener,noreferrer')
    if (!w) {
      setErr('Autorisez les pop-ups pour télécharger le PDF.')
      return
    }
    w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><title>Formulaire de rétractation – SecurPats</title>
      <style>
        body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 16px;line-height:1.5;color:#111}
        h1{font-size:1.25rem} pre{white-space:pre-wrap;font-family:inherit}
        @media print{body{margin:0}}
      </style></head><body>
      <h1>Formulaire type de rétractation – SecurPats</h1>
      <pre>${letter.replace(/</g, '&lt;')}</pre>
      <p style="margin-top:2rem;font-size:0.85rem;color:#555">Document généré depuis securpats.fr — utilisez « Imprimer » puis « Enregistrer au format PDF ».</p>
      <script>window.onload=()=>{window.print()}</script>
      </body></html>`)
    w.document.close()
  }

  const submitOnline = async () => {
    setBusy(true)
    setErr('')
    setMsg('')
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      const sb = getSupabaseSafe()
      if (sb) {
        const { data: { session } } = await sb.auth.getSession()
        if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
      }
      const isYearly = /annuel|49/i.test(product)
      const isMonthly = /mensuel|4[,.]99/i.test(product)
      const contractType = isYearly ? 'subscription_yearly' : isMonthly ? 'subscription_monthly' : 'shop_order'
      const res = await fetch(apiUrl('/api/retractation'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          scope: 'request',
          userId: currentUser?.id,
          email: currentUser?.email || email,
          confirmationEmail: email,
          consumerName: name,
          consumerAddress: address,
          contractType,
          contractLabel: product || 'Contrat SecurPats',
          orderNumber: orderNumber || undefined,
          confirm: true,
          requestBody: letter,
          source: 'formulaire_type',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Envoi impossible')
      setMsg(`Demande enregistrée (réf. ${data.reference}). Un accusé de réception a été envoyé à ${email}.`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Erreur')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PublicLayout>
      <section className="py-10 sm:py-16">
        <div className="max-w-3xl mx-auto px-4 space-y-6">
          <Link to="/cgv" className="text-sm text-slate-500 hover:text-slate-700">← CGV — Droit de rétractation</Link>
          <h1 className="text-3xl font-bold text-slate-900">Formulaire type de rétractation</h1>
          <p className="text-slate-600">
            Modèle réglementaire. Destinataire : Johanna Hayer, entrepreneur individuel, Welfare Coach – SecurPats.
            Coordonnées officielles reprises des mentions légales (aucune donnée inventée).
          </p>

          <Card className="space-y-4">
            <label className="block text-sm font-medium text-slate-800">
              Abonnement ou produit concerné
              <input className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={product} onChange={(e) => setProduct(e.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-800">
              Numéro de commande
              <input className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-800">
              Commandé le / reçu le
              <input type="date" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={orderedOn} onChange={(e) => setOrderedOn(e.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-800">
              Nom du consommateur
              <input className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-800">
              Adresse du consommateur
              <textarea className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-800">
              E-mail pour l’accusé de réception
              <input type="email" required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-800">
              Date
              <input type="date" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          </Card>

          <Card>
            <h2 className="font-semibold text-slate-900 mb-2">Aperçu</h2>
            <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans bg-slate-50 rounded-xl p-4 border border-slate-100">{letter}</pre>
          </Card>

          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" icon={Download} onClick={downloadPdf}>
              Télécharger / imprimer en PDF
            </Button>
            <Button type="button" icon={Send} disabled={busy || !email} onClick={() => void submitOnline()}>
              {busy ? 'Envoi…' : 'Envoyer ma demande en ligne'}
            </Button>
            <Link to="/retractation">
              <Button type="button" variant="ghost">Parcours guidé</Button>
            </Link>
          </div>
          {msg && <p className="text-sm text-emerald-700" role="status">{msg}</p>}
          {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
          <p className="text-xs text-slate-500">
            Envoi papier : signature manuscrite obligatoire. Destinataire postal : {l.fullAddress}.
          </p>
        </div>
      </section>
    </PublicLayout>
  )
}
