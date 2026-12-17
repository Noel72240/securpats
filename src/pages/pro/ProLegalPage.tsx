import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { ProSecoursShell } from '@/components/pro/ProSecoursShell'
import { useApp } from '@/contexts/AppContext'
import { PRO_LEGAL_SHORT } from '@/lib/pro/branding'
import { LEGAL_VERSION } from '@/lib/legal/constants'

function LegalBody() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Cadre légal — SécurPats Secours</h1>
        <p className="opacity-70 text-sm mt-1">Version documents : {LEGAL_VERSION}</p>
      </div>

      <section className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-2">
        <h2 className="font-semibold">Nature de l’application</h2>
        <p className="text-sm opacity-80 leading-relaxed">{PRO_LEGAL_SHORT.notOfficialApp}</p>
      </section>

      <section className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-2">
        <h2 className="font-semibold">Logos & emblèmes institutionnels</h2>
        <p className="text-sm opacity-80 leading-relaxed">{PRO_LEGAL_SHORT.logoRule}</p>
        <ul className="text-sm opacity-75 list-disc pl-5 space-y-1">
          <li>Interdiction d’utiliser un logo officiel sans autorisation écrite du service.</li>
          <li>Dépôt de la référence d’autorisation (courrier / convention) côté administration SécurPats.</li>
          <li>Tant que non autorisé : affichage d’une marque partenaire distincte (non officielle).</li>
          <li>
            L’usage des emblèmes de l’État et des forces de sécurité est réglementé ; tout abus peut
            engager la responsabilité civile et pénale.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-2">
        <h2 className="font-semibold">Finalité & proportionnalité (RGPD)</h2>
        <p className="text-sm opacity-80 leading-relaxed">{PRO_LEGAL_SHORT.purpose}</p>
        <p className="text-sm opacity-80 leading-relaxed">{PRO_LEGAL_SHORT.logging}</p>
        <ul className="text-sm opacity-75 list-disc pl-5 space-y-1">
          <li>Base : intérêt vital / mission de secours animal + habilitation professionnelle.</li>
          <li>Accès limité aux comptes validés (organisation + profil).</li>
          <li>Pas de revente, pas d’usage hors urgence / mission.</li>
          <li>Conservation des journaux d’accès pour audit de sécurité.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-2">
        <h2 className="font-semibold">Engagements de l’opérateur</h2>
        <ul className="text-sm opacity-75 list-disc pl-5 space-y-1">
          <li>Confidentialité des fiches consultées.</li>
          <li>Pas de capture / diffusion hors nécessité opérationnelle.</li>
          <li>Alerte référents uniquement si permission « alert » et contexte justifié.</li>
          <li>Signalement immédiat de tout accès non autorisé à SécurPats.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-3">
        <h2 className="font-semibold">Documents complets</h2>
        <div className="flex flex-col gap-2 text-sm">
          <Link className="underline text-teal-200" to="/mentions-legales">Mentions légales</Link>
          <Link className="underline text-teal-200" to="/cgu">CGU</Link>
          <Link className="underline text-teal-200" to="/confidentialite">Politique de confidentialité</Link>
          <Link className="underline text-teal-200" to="/rgpd">RGPD</Link>
          <Link className="underline text-teal-200" to="/informations-legales">Hub informations légales</Link>
        </div>
      </section>
    </div>
  )
}

export default function ProLegalPage() {
  const { currentUser, authLoading } = useApp()
  const isPro =
    currentUser?.role === 'pro_rescue' || currentUser?.role === 'admin'

  if (authLoading) return null

  if (isPro) {
    return (
      <ProSecoursShell>
        <div className="text-white">
          <LegalBody />
        </div>
      </ProSecoursShell>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="max-w-lg mx-auto px-4 py-10 space-y-6">
        <Link to="/pro/connexion" className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white">
          <ArrowLeft className="w-4 h-4" />
          Retour connexion
        </Link>
        <LegalBody />
      </div>
    </div>
  )
}
