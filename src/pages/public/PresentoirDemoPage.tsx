import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  FileText,
  Home,
  Lock,
  PawPrint,
  Phone,
  Pill,
  QrCode,
  Shield,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageSEO } from '@/components/seo/PageSEO'
import { calculateAge, formatDate, formatFileSize } from '@/lib/utils'
import { PLAN_PRICES, DOCUMENT_LABELS } from '@/types'
import {
  DEMO_DOCUMENTS,
  DEMO_LOCKED_WITHOUT_SUB,
  DEMO_OWNER,
  DEMO_PETS,
  DEMO_REFERENTS,
  getPresentoirUrl,
  type DemoDocument,
} from '@/lib/demo/presentoirData'

type Tab = 'accueil' | 'animaux' | 'referents' | 'documents' | 'qr'

const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'accueil', label: 'Accueil', icon: Home },
  { id: 'animaux', label: 'Animaux', icon: PawPrint },
  { id: 'referents', label: 'Référents', icon: Users },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'qr', label: 'QR Code', icon: QrCode },
]

export default function PresentoirDemoPage() {
  const [tab, setTab] = useState<Tab>('accueil')
  const [openDoc, setOpenDoc] = useState<DemoDocument | null>(null)
  const presentoirUrl = useMemo(() => getPresentoirUrl(), [])
  const ownerName = `${DEMO_OWNER.firstName} ${DEMO_OWNER.lastName}`

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-28">
      <PageSEO
        title="Démo présentoir — espace propriétaire fictif"
        description="Scannez le QR du présentoir SécurPats : découvrez un espace propriétaire complet (animaux, référents, documents) et pourquoi s’abonner."
        path="/presentoir"
        noIndex
      />

      {/* Bandeau démo */}
      <div className="bg-amber-500 text-amber-950 text-center text-sm font-semibold py-2 px-3">
        <span className="inline-flex items-center gap-1.5 justify-center flex-wrap">
          <Sparkles className="w-4 h-4" />
          Démonstration présentoir — données 100 % fictives · aucun compte requis
        </span>
      </div>

      <header className="bg-gradient-to-br from-brand-800 via-brand-700 to-brand-600 text-white">
        <div className="max-w-lg mx-auto px-4 pt-5 pb-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <Link to="/" className="font-bold text-xl tracking-tight text-white">
              SécurPats
            </Link>
            <span className="text-[11px] uppercase tracking-wider bg-white/15 rounded-full px-2.5 py-1">
              Espace propriétaire
            </span>
          </div>
          <p className="text-brand-100 text-sm mb-1">Bonjour,</p>
          <h1 className="text-2xl font-extrabold tracking-tight">{ownerName}</h1>
          <p className="text-brand-100 text-sm mt-1">
            {DEMO_PETS.length} animaux protégés · abonnement actif (démo)
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 text-xs bg-white/15 rounded-full px-2.5 py-1">
              <Shield className="w-3.5 h-3.5" /> Protection complète
            </span>
            <span className="inline-flex items-center gap-1 text-xs bg-white/15 rounded-full px-2.5 py-1">
              <Bell className="w-3.5 h-3.5" /> Alertes référents
            </span>
          </div>
        </div>
      </header>

      <nav className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-lg mx-auto flex overflow-x-auto no-scrollbar">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 min-w-[4.5rem] flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors ${
                tab === id ? 'text-brand-700 border-b-2 border-brand-600' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-lg mx-auto px-4 py-5 space-y-4">
        {tab === 'accueil' && (
          <>
            <section className="rounded-2xl border border-red-100 bg-gradient-to-b from-red-50 to-white p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900">Et si demain vous n’étiez pas là ?</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Avec SécurPats, un simple scan du QR donne accès aux fiches, aux référents et
                    aux documents — pour que Luna, Milo et Nori restent protégés.
                  </p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-3 gap-2">
              {[
                { n: DEMO_PETS.length, l: 'Animaux' },
                { n: DEMO_REFERENTS.length, l: 'Référents' },
                { n: DEMO_DOCUMENTS.length, l: 'Documents' },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl bg-white border border-slate-100 p-3 text-center shadow-sm">
                  <p className="text-2xl font-extrabold text-brand-700">{s.n}</p>
                  <p className="text-[11px] text-slate-500 font-medium">{s.l}</p>
                </div>
              ))}
            </div>

            <section className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm space-y-3">
              <h3 className="font-semibold text-slate-900">Ce que débloque l’abonnement</h3>
              {DEMO_LOCKED_WITHOUT_SUB.map((item) => (
                <div key={item.title} className="flex gap-3 items-start">
                  <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center flex-shrink-0">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{item.detail}</p>
                  </div>
                </div>
              ))}
            </section>

            <section className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm">
              <h3 className="font-semibold text-slate-900 mb-3">Animaux du foyer (aperçu)</h3>
              <div className="space-y-2">
                {DEMO_PETS.map((pet) => (
                  <button
                    key={pet.id}
                    type="button"
                    onClick={() => setTab('animaux')}
                    className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 text-left"
                  >
                    <img src={pet.photo} alt={pet.name} className="w-12 h-12 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{pet.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {pet.species} · {pet.breed}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {tab === 'animaux' &&
          DEMO_PETS.map((pet) => (
            <article
              key={pet.id}
              className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 space-y-3"
            >
              <div className="flex gap-4">
                <img src={pet.photo} alt={pet.name} className="w-20 h-20 rounded-2xl object-cover" />
                <div>
                  <h2 className="text-xl font-bold">{pet.name}</h2>
                  <p className="text-sm text-slate-600">
                    {pet.species} — {pet.breed}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <Badge>{pet.sex}</Badge>
                    <Badge variant="info">{calculateAge(pet.birthDate)}</Badge>
                    <Badge>{pet.weight} kg</Badge>
                  </div>
                </div>
              </div>
              {pet.allergies !== 'Aucune connue' && (
                <div className="rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-800">
                  <strong>Allergies :</strong> {pet.allergies}
                </div>
              )}
              {pet.treatments && (
                <p className="text-sm text-slate-600">
                  <Pill className="w-4 h-4 inline mr-1 text-brand-600" />
                  {pet.treatments}
                </p>
              )}
              <p className="text-sm text-amber-900 bg-amber-50 border border-amber-100 rounded-xl p-3">
                {pet.specialInstructions}
              </p>
              <div className="text-sm border-t border-slate-100 pt-3">
                <p className="font-medium flex items-center gap-1">
                  <Stethoscope className="w-4 h-4 text-brand-600" />
                  {pet.vetName}
                </p>
                <p className="text-brand-700 flex items-center gap-1 mt-1">
                  <Phone className="w-3.5 h-3.5" />
                  {pet.vetPhone}
                </p>
              </div>
            </article>
          ))}

        {tab === 'referents' && (
          <section className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
            <h2 className="font-bold text-slate-900 mb-1">Référents prioritaires</h2>
            <p className="text-xs text-slate-500 mb-4">
              En urgence, ils sont contactés dans cet ordre — grâce à l’abonnement.
            </p>
            <ol className="space-y-3">
              {DEMO_REFERENTS.map((r) => (
                <li
                  key={r.id}
                  className="flex gap-3 items-start border border-slate-100 rounded-xl p-3"
                >
                  <span className="w-8 h-8 rounded-full bg-brand-600 text-white text-sm font-bold flex items-center justify-center flex-shrink-0">
                    {r.priority}
                  </span>
                  <div>
                    <p className="font-semibold">
                      {r.firstName} {r.lastName}
                    </p>
                    <p className="text-xs text-slate-500">{r.address}</p>
                    <p className="text-sm text-brand-700 mt-1 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      {r.phone}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {tab === 'documents' && (
          <>
            <div className="rounded-xl bg-brand-50 border border-brand-100 p-3 text-sm text-brand-900 flex gap-2">
              <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <p>
                Sans abonnement, ces documents ne seraient pas accessibles en urgence. Ici tout est
                fictif — touchez une carte pour « ouvrir » un faux document.
              </p>
            </div>
            <div className="space-y-2">
              {DEMO_DOCUMENTS.map((doc) => {
                const pet = DEMO_PETS.find((p) => p.id === doc.petId)
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setOpenDoc(doc)}
                    className="w-full text-left rounded-2xl bg-white border border-slate-100 shadow-sm p-4 hover:border-brand-200 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 truncate">{doc.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {DOCUMENT_LABELS[doc.category]}
                          {pet ? ` · ${pet.name}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {formatDate(doc.uploadedAt)} · {formatFileSize(doc.fileSize)} · démo
                        </p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {tab === 'qr' && (
          <section className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5 text-center space-y-4">
            <h2 className="font-bold text-slate-900">QR du présentoir</h2>
            <p className="text-sm text-slate-600">
              C’est ce QR que vos clients scannent sur le stand. Il ouvre cette démo — sans code, sans
              connexion.
            </p>
            <div className="inline-block p-4 bg-white rounded-2xl border-2 border-brand-200">
              <QRCodeSVG value={presentoirUrl} size={180} level="H" includeMargin />
            </div>
            <p className="text-xs text-slate-500 break-all">{presentoirUrl}</p>
            <div className="rounded-xl bg-slate-50 p-3 text-left text-sm text-slate-600 space-y-2">
              <p className="font-semibold text-slate-900">Sur une vraie fiche abonnée :</p>
              <p>Le QR mène à la fiche famille d’urgence + documents + alertes référents.</p>
            </div>
          </section>
        )}

        <section className="rounded-2xl border-2 border-brand-500 bg-white p-5 shadow-lg shadow-brand-500/10 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-600">Pourquoi s’abonner ?</p>
          <h2 className="text-xl font-extrabold text-slate-900 leading-snug">
            Tout ce que vous venez de voir… c’est ce que l’abonnement active pour de vrai.
          </h2>
          <p className="text-sm text-slate-600">
            Dès {String(PLAN_PRICES.monthly).replace('.', ',')} €/mois — ou{' '}
            {String(PLAN_PRICES.yearly).replace('.', ',')} €/an — vos animaux ont une protection
            continue : QR, documents, référents, alertes.
          </p>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {[
              'Fiches animaux illimitées',
              'Référents d’urgence',
              'Documents toujours disponibles',
              'QR Code + carte imprimable',
            ].map((line) => (
              <li key={line} className="flex items-center gap-2">
                <Check className="w-4 h-4 text-brand-600 flex-shrink-0" />
                {line}
              </li>
            ))}
          </ul>
          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <Link to="/inscription" className="flex-1">
              <Button className="w-full" icon={ArrowRight}>
                Créer mon compte
              </Button>
            </Link>
            <Link to="/tarifs" className="flex-1">
              <Button variant="outline" className="w-full">
                Voir les tarifs
              </Button>
            </Link>
          </div>
        </section>
      </main>

      {/* CTA sticky mobile */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur p-3 safe-pb">
        <div className="max-w-lg mx-auto flex gap-2">
          <Link to="/inscription" className="flex-1">
            <Button className="w-full" icon={ArrowRight}>
              S’abonner — {String(PLAN_PRICES.monthly).replace('.', ',')} €/mois
            </Button>
          </Link>
        </div>
      </div>

      {openDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpenDoc(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md max-h-[85vh] overflow-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-amber-700 font-bold">
                  Document fictif
                </p>
                <h3 className="font-bold text-slate-900">{openDoc.previewTitle}</h3>
              </div>
              <button
                type="button"
                className="p-2 rounded-lg hover:bg-slate-100"
                onClick={() => setOpenDoc(null)}
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 font-mono text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                {openDoc.previewBody}
              </div>
              <p className="text-xs text-slate-500 mt-3">
                Avec un vrai abonnement, ce fichier serait le document réel du propriétaire —
                consultable dès qu’on scanne le QR.
              </p>
              <Link to="/inscription" className="block mt-4">
                <Button className="w-full" icon={ArrowRight}>
                  Je protège mes animaux
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
