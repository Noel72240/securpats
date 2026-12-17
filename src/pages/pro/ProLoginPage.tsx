import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Shield } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useApp } from '@/contexts/AppContext'
import { challengeAndVerifyTotp, getMfaStatus } from '@/lib/pro/mfa'
import { defaultBrandForMark, PRO_LEGAL_SHORT } from '@/lib/pro/branding'
import { ProOrgBrandMark } from '@/components/pro/ProOrgBrandMark'

export default function ProLoginPage() {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [factorId, setFactorId] = useState<string | null>(null)
  const [needMfa, setNeedMfa] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [acceptedLegal, setAcceptedLegal] = useState(false)
  const { loginPro, logout } = useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || '/pro'

  const sdisBrand = { id: 'sdis', name: 'SDIS', kind: 'sdis', ...defaultBrandForMark('sdis') }
  const gendBrand = {
    id: 'gendarmerie',
    name: 'Gendarmerie',
    kind: 'gendarmerie',
    ...defaultBrandForMark('gendarmerie'),
  }

  const finishLogin = async (userRole: string) => {
    if (userRole !== 'pro_rescue' && userRole !== 'admin') {
      await logout()
      setError('Accès réservé aux professionnels habilités. Pas d’inscription libre.')
      return
    }
    navigate(next.startsWith('/') ? next : '/pro', { replace: true })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (!needMfa && !acceptedLegal) {
      setLoading(false)
      setError('Veuillez accepter le cadre légal d’usage professionnel.')
      return
    }

    if (needMfa && factorId) {
      const verified = await challengeAndVerifyTotp(factorId, otp)
      setLoading(false)
      if (verified.error) {
        setError(verified.error)
        return
      }
      navigate(next.startsWith('/') ? next : '/pro', { replace: true })
      return
    }

    const user = await loginPro(loginId, password)
    if (!user) {
      setLoading(false)
      setError('Identifiant ou mot de passe incorrect.')
      return
    }

    if (user.role !== 'pro_rescue' && user.role !== 'admin') {
      setLoading(false)
      await logout()
      setError('Accès réservé aux professionnels habilités. Pas d’inscription libre.')
      return
    }

    const mfa = await getMfaStatus()
    if (mfa.enabled && mfa.aal !== 'aal2' && mfa.factorId) {
      setFactorId(mfa.factorId)
      setNeedMfa(true)
      setLoading(false)
      return
    }

    setLoading(false)
    await finishLogin(user.role)
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#1e293b_0%,_#020617_55%)] text-white">
      <div className="max-w-md mx-auto px-4 py-10">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white mb-6">
          <ArrowLeft className="w-4 h-4" />
          Retour au site
        </Link>

        <div className="rounded-3xl border border-white/15 bg-white/5 backdrop-blur-md p-6 sm:p-8 shadow-2xl">
          <div className="text-center mb-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white text-slate-900 text-xs font-semibold mb-4">
              <Shield className="w-3.5 h-3.5" />
              SécurPats Secours
            </div>
            <h1 className="text-2xl font-bold mb-2">Espace professionnel</h1>
            <p className="text-white/70 text-sm">
              Une app pour SDIS & Gendarmerie — scan QR terrain, fiches et alertes contrôlées.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-7">
            <div className="rounded-2xl border border-white/10 bg-black/20 p-3 flex flex-col items-center">
              <ProOrgBrandMark brand={sdisBrand} size="md" />
              <p className="text-xs font-semibold mt-2">Compte SDIS</p>
              <p className="text-[10px] text-white/55 text-center mt-1">Logo SDIS sur le compte SDIS</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/20 p-3 flex flex-col items-center">
              <ProOrgBrandMark brand={gendBrand} size="md" />
              <p className="text-xs font-semibold mt-2">Compte Gendarmerie</p>
              <p className="text-[10px] text-white/55 text-center mt-1">Logo Gendarmerie sur ce compte</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!needMfa ? (
              <>
                <Input
                  label="Identifiant"
                  type="text"
                  autoComplete="username"
                  required
                  value={loginId}
                  onChange={e => setLoginId(e.target.value)}
                  placeholder="sdis ou gendarmerie"
                  className="bg-white text-slate-900"
                />
                <Input
                  label="Mot de passe"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="bg-white text-slate-900"
                />
                <label className="flex items-start gap-3 text-xs text-white/75 leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={acceptedLegal}
                    onChange={e => setAcceptedLegal(e.target.checked)}
                  />
                  <span>
                    J’accepte le cadre légal d’usage pro (confidentialité, journalisation, logos
                    sous autorisation).{' '}
                    <Link to="/pro/legal" className="underline text-teal-200">
                      Lire
                    </Link>
                  </span>
                </label>
              </>
            ) : (
              <Input
                label="Code 2FA"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={otp}
                onChange={e => setOtp(e.target.value)}
                placeholder="123456"
                className="bg-white text-slate-900"
              />
            )}

            {error && (
              <div className="rounded-xl bg-red-500/20 border border-red-300/30 p-3 text-sm text-red-100">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : needMfa ? 'Valider le 2FA' : 'Se connecter'}
            </Button>
          </form>

          <p className="text-[11px] text-white/50 mt-6 leading-relaxed">
            {PRO_LEGAL_SHORT.notOfficialApp} {PRO_LEGAL_SHORT.logoRule}
          </p>
        </div>
      </div>
    </div>
  )
}
