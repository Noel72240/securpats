import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Briefcase, Handshake, Shield } from 'lucide-react'
import { AuthShell } from '@/components/layout/AuthShell'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useApp } from '@/contexts/AppContext'
import { fetchActivePartnerTariff, fetchMyAnimalPartner } from '@/lib/partner/api'
import type { AnimalPartner, PartnerTariffSchedule } from '@/lib/partner/types'

/**
 * Landing partenaires animaliers + accès espace connecté.
 */
export default function PartnerHomePage() {
  const { currentUser } = useApp()
  const [partner, setPartner] = useState<AnimalPartner | null>(null)
  const [tariff, setTariff] = useState<PartnerTariffSchedule | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      const tar = await fetchActivePartnerTariff()
      if (!cancelled) setTariff(tar.tariff)
      if (!currentUser?.id) {
        setPartner(null)
        return
      }
      setLoading(true)
      const mine = await fetchMyAnimalPartner(currentUser.id)
      if (!cancelled) setPartner(mine.partner)
      setLoading(false)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [currentUser?.id])

  return (
    <AuthShell>
      <section className="py-12 sm:py-16 bg-gradient-to-b from-emerald-50 to-white">
        <div className="max-w-2xl mx-auto px-4 space-y-6">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700">
            <ArrowLeft className="w-4 h-4" />
            Retour au site
          </Link>

          <Card padding="lg" className="space-y-4 border border-emerald-100">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900 text-white text-xs font-semibold">
              <Handshake className="w-3.5 h-3.5" />
              Partenaires animaliers
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Espace professionnel partenaire</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Destiné aux professionnels type pension / transport / garde d’urgence. Compte validé par
              SécurPats. Les prestations sont facturées directement au payeur identifié par le propriétaire —
              SécurPats n’avance pas les frais et ne garantit pas le règlement.
            </p>
            <ul className="text-sm text-slate-700 space-y-2 list-disc pl-5">
              <li>Calendrier de disponibilités et statut immédiat</li>
              <li>Communes d’intervention + rayon km</li>
              <li>Propositions de missions (accepter / refuser)</li>
              <li>SIRET, RC pro, ACACED et prestations</li>
            </ul>
            {!partner && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950 flex gap-2">
                <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                Les comptes partenaires sont créés uniquement par SécurPats (admin). Vous recevez email + mot
                de passe, puis vous vous connectez ici — pas de compte propriétaire.
              </div>
            )}
            {!currentUser && (
              <div className="flex flex-col sm:flex-row gap-2">
                <Link to="/partenaire/connexion" className="flex-1">
                  <Button className="w-full">
                    Se connecter
                  </Button>
                </Link>
                <Link to="/contact" className="flex-1">
                  <Button className="w-full" variant="outline">Contacter SécurPats</Button>
                </Link>
              </div>
            )}
            {currentUser && !partner && !loading && (
              <div className="space-y-2">
                <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Votre session actuelle n’est pas un compte partenaire. Déconnectez-vous puis utilisez les
                  identifiants fournis par SécurPats.
                </p>
                <Link to="/partenaire/connexion">
                  <Button className="w-full" variant="outline">Connexion partenaire</Button>
                </Link>
              </div>
            )}
          </Card>

          {partner && (
            <Card padding="lg" className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Votre fiche</p>
                <h2 className="text-lg font-bold text-slate-900">{partner.companyName}</h2>
                <p className="text-sm text-slate-500">
                  {[partner.homeCommune?.label || partner.city, partner.siret ? `SIRET ${partner.siret}` : null]
                    .filter(Boolean)
                    .join(' · ') || 'Profil partenaire'}
                  {partner.pilotPartner ? ' · Pilote' : ''}
                  {partner.validatedAt ? ' · Validé' : ' · En attente de validation'}
                  {partner.suspendedAt ? ' · Suspendu' : ''}
                </p>
              </div>
              <Link to="/partenaire/tableau-de-bord">
                <Button className="w-full" icon={Briefcase}>
                  Accéder à mes missions et disponibilités
                </Button>
              </Link>
            </Card>
          )}

          {tariff && (
            <Card padding="lg" className="space-y-3">
              <h3 className="font-semibold text-slate-900">{tariff.title}</h3>
              <p className="text-sm text-slate-600">{tariff.bodyMd}</p>
              <ul className="text-sm text-slate-700 space-y-1">
                {tariff.items.map(item => (
                  <li key={item.code} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
                    <span>{item.label}</span>
                    <span className="font-medium tabular-nums">
                      {item.from_euros ?? '—'} – {item.to_euros ?? '—'} €
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500">Version {tariff.version}</p>
            </Card>
          )}
        </div>
      </section>
    </AuthShell>
  )
}
