import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ExternalLink, Flag, Handshake, KeyRound, Loader2, QrCode, ShieldCheck, CheckCircle2, XCircle, Scale,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useApp } from '@/contexts/AppContext'
import { ProSecoursShell } from '@/components/pro/ProSecoursShell'
import { ProOrgBrandMark } from '@/components/pro/ProOrgBrandMark'
import {
  fetchMyProAccessLogs,
  fetchMyProOrgBrand,
  fetchMyProProfile,
  fetchSignalementsAVerifier,
  updateSignalementStatus,
  type ProProfile,
  type PublicSignalementRow,
} from '@/lib/pro/services'
import { defaultBrandForMark, type ProOrgBrand } from '@/lib/pro/branding'
import { getMfaStatus } from '@/lib/pro/mfa'

/** Formulaire permanent candidatures partenaires animaliers (demande Johanna). */
export const PARTNER_APPLICATION_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSedH9-yEzK-Cqe7sRl2TnZ3RbNg2yAiawlOaVS2hfYbm_vBNA/viewform?usp=header'

export default function ProDashboardPage() {
  const { currentUser } = useApp()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<ProProfile | null>(null)
  const [brand, setBrand] = useState<ProOrgBrand>({
    id: '',
    name: 'SécurPats Secours',
    kind: 'autre',
    ...defaultBrandForMark('generic'),
  })
  const [mfaEnabled, setMfaEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([])
  const [signalements, setSignalements] = useState<PublicSignalementRow[]>([])
  const [sigBusy, setSigBusy] = useState<string | null>(null)
  const [sigError, setSigError] = useState('')

  const reloadLists = async () => {
    const [logsRes, sigRes] = await Promise.all([
      fetchMyProAccessLogs(12),
      fetchSignalementsAVerifier(20),
    ])
    setLogs(logsRes.logs as Array<Record<string, unknown>>)
    setSignalements(sigRes.rows)
    if (sigRes.error) setSigError(sigRes.error)
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [{ profile: p }, mfa, brandRes] = await Promise.all([
        fetchMyProProfile(),
        getMfaStatus(),
        fetchMyProOrgBrand(),
      ])
      if (cancelled) return
      setProfile(p)
      setMfaEnabled(mfa.enabled)
      if (brandRes.brand) setBrand(brandRes.brand)
      await reloadLists()
      if (!cancelled) setLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const validated = Boolean(profile?.validatedAt) || currentUser?.role === 'admin'
  const canAlert =
    profile?.permissionLevel === 'alert' ||
    profile?.permissionLevel === 'org_admin' ||
    currentUser?.role === 'admin'

  const classify = async (id: string, status: 'handled' | 'rejected') => {
    setSigBusy(id)
    setSigError('')
    const { error } = await updateSignalementStatus(id, status)
    setSigBusy(null)
    if (error) {
      setSigError(error)
      return
    }
    setSignalements(prev => prev.filter(s => s.id !== id))
  }

  return (
    <ProSecoursShell>
      <div className="space-y-5 text-white">
        <div className="flex items-start gap-4">
          <ProOrgBrandMark brand={brand} size="lg" />
          <div className="min-w-0 pt-1">
            <p className="text-xs uppercase tracking-[0.2em] text-white/60">SécurPats Secours</p>
            <h1 className="text-2xl font-bold mt-1 leading-tight">
              {brand.legalDisplayName || brand.name}
            </h1>
            <p className="text-sm text-white/75 mt-1">
              Bonjour {currentUser?.firstName}. Scan QR, fiche complète, alerte contrôlée.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-white/60" />
          </div>
        ) : (
          <>
            {!validated && (
              <div className="rounded-2xl border border-amber-300/40 bg-amber-500/20 p-4 text-amber-50">
                <p className="font-semibold">Compte en attente de validation</p>
                <p className="text-sm mt-1 opacity-90">
                  Organisation / profil non validés : scan et fiches indisponibles.
                </p>
              </div>
            )}

            <Link
              to="/pro/proposer-mission"
              className="block w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/15"
            >
              Proposer une mission animalière
            </Link>

            <div className="rounded-3xl border border-teal-300/40 bg-teal-500/15 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-teal-400/20 flex items-center justify-center shrink-0">
                  <Handshake className="w-5 h-5 text-teal-100" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-white">QR permanent — candidatures partenaires</p>
                  <p className="text-sm text-white/75 mt-1">
                    Formulaire d’intégration réseau SécurPats (pet-sitting, pension, transport…). Affichez ou
                    partagez ce QR sur le terrain.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <a
                  href={PARTNER_APPLICATION_FORM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-2xl bg-white p-3 shadow-lg"
                  title="Ouvrir le formulaire"
                >
                  <img
                    src="/pro/qr-formulaire-partenaires.png"
                    alt="QR code formulaire partenaires animaliers"
                    className="w-40 h-40 object-contain"
                    width={160}
                    height={160}
                  />
                </a>
                <div className="space-y-2 text-center sm:text-left w-full">
                  <a
                    href={PARTNER_APPLICATION_FORM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full sm:w-auto rounded-xl bg-white text-slate-900 px-4 py-2.5 text-sm font-semibold hover:bg-teal-50"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Ouvrir le formulaire
                  </a>
                  <p className="text-[11px] text-white/55 break-all">
                    {PARTNER_APPLICATION_FORM_URL}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!validated}
              onClick={() => navigate('/pro/scan')}
              className="w-full rounded-3xl border border-white/20 bg-white text-slate-950 px-5 py-6 text-left shadow-xl disabled:opacity-50"
            >
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-white"
                  style={{ background: brand.brandPrimary }}
                >
                  <QrCode className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-lg font-bold">Scanner un QR code</p>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Caméra terrain — ouverture immédiate de la fiche
                  </p>
                </div>
              </div>
            </button>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="w-4 h-4" /> Statut
                </div>
                <ul className="text-xs text-white/75 space-y-1">
                  <li>Permission : {profile?.permissionLevel || (currentUser?.role === 'admin' ? 'admin' : '—')}</li>
                  <li>Validation : {validated ? 'active' : 'en attente'}</li>
                  <li>2FA : {mfaEnabled ? 'activé' : 'à configurer'}</li>
                  <li>Alerte : {canAlert ? 'autorisée' : 'lecture seule'}</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <KeyRound className="w-4 h-4" /> Sécurité
                </div>
                <p className="text-xs text-white/75">2FA recommandé avant intervention.</p>
                <Link to="/pro/securite">
                  <Button size="sm" variant={mfaEnabled ? 'secondary' : 'primary'} className="mt-1">
                    {mfaEnabled ? 'Gérer 2FA' : 'Activer 2FA'}
                  </Button>
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2 font-semibold">
                <Flag className="w-4 h-4" />
                Signalements ({signalements.length})
              </div>
              {sigError && <p className="text-sm text-amber-200">{sigError}</p>}
              {signalements.length === 0 ? (
                <p className="text-sm text-white/60">Aucun signalement en attente.</p>
              ) : (
                <ul className="space-y-3">
                  {signalements.map(s => (
                    <li key={s.id} className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2">
                      <div className="flex justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm">{s.motif}</p>
                          <p className="text-[11px] text-white/55 mt-0.5">
                            {new Date(s.created_at).toLocaleString('fr-FR')} ·{' '}
                            {s.token_type === 'owner' ? 'QR foyer' : 'QR animal'}
                          </p>
                        </div>
                        <Link
                          to={s.token_type === 'owner' ? `/famille/${s.qr_token}` : `/secours/${s.qr_token}`}
                          className="text-xs underline text-teal-200 shrink-0"
                        >
                          Fiche
                        </Link>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={CheckCircle2}
                          disabled={sigBusy === s.id}
                          onClick={() => void classify(s.id, 'handled')}
                        >
                          Traité
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          icon={XCircle}
                          disabled={sigBusy === s.id}
                          onClick={() => void classify(s.id, 'rejected')}
                        >
                          Rejeter
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-3">
              <p className="font-semibold">Consultations récentes</p>
              {logs.length === 0 ? (
                <p className="text-sm text-white/60">Aucune consultation.</p>
              ) : (
                <ul className="text-sm space-y-2">
                  {logs.map(log => {
                    const token = String(log.qr_token || '')
                    const path = token
                      ? log.token_type === 'owner'
                        ? `/famille/${token}`
                        : `/secours/${token}`
                      : null
                    return (
                      <li key={String(log.id)} className="flex justify-between gap-3 border-b border-white/10 pb-2">
                        <span className="text-white/70 text-xs">
                          {String(log.created_at || '')} · {String(log.action || '')}
                        </span>
                        {path && (
                          <Link to={path} className="text-teal-200 text-xs underline shrink-0">
                            Rouvrir
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <Link
              to="/pro/legal"
              className="flex items-center gap-2 text-sm text-white/70 hover:text-white underline"
            >
              <Scale className="w-4 h-4" /> Cadre légal, logos & RGPD
            </Link>
          </>
        )}
      </div>
    </ProSecoursShell>
  )
}
