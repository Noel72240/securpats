import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Loader2, Shield } from 'lucide-react'
import { ProSecoursShell } from '@/components/pro/ProSecoursShell'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { enrollTotp, getMfaStatus, unenrollTotp, verifyTotpEnrollment } from '@/lib/pro/mfa'
import { fetchMyProProfile } from '@/lib/pro/services'

export default function ProSecurityPage() {
  const location = useLocation()
  const forceMfa = Boolean((location.state as { forceMfa?: boolean } | null)?.forceMfa)
  const [loading, setLoading] = useState(true)
  const [enabled, setEnabled] = useState(false)
  const [mfaRequired, setMfaRequired] = useState(true)
  const [factorId, setFactorId] = useState<string | null>(null)
  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null)
  const [qrCode, setQrCode] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    const [status, { profile }] = await Promise.all([getMfaStatus(), fetchMyProProfile()])
    setEnabled(status.enabled)
    setFactorId(status.factorId)
    setMfaRequired(profile?.mfaRequired ?? true)
    setLoading(false)
  }

  useEffect(() => {
    void refresh()
  }, [])

  const startEnroll = async () => {
    setBusy(true)
    setError('')
    setMessage('')
    const result = await enrollTotp()
    setBusy(false)
    if (result.error || !result.data) {
      setError(result.error || 'Impossible de démarrer le 2FA')
      return
    }
    setEnrollFactorId(result.data.factorId)
    setQrCode(result.data.qrCode)
    setSecret(result.data.secret)
  }

  const confirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enrollFactorId) return
    setBusy(true)
    setError('')
    const result = await verifyTotpEnrollment(enrollFactorId, code)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setMessage('Double authentification activée.')
    setEnrollFactorId(null)
    setQrCode('')
    setSecret('')
    setCode('')
    await refresh()
  }

  const removeMfa = async () => {
    if (!factorId) return
    if (!window.confirm('Désactiver la double authentification ?')) return
    setBusy(true)
    const result = await unenrollTotp(factorId)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setMessage('2FA désactivé.')
    await refresh()
  }

  return (
    <ProSecoursShell>
      <div className="space-y-4 text-white">
        <Link to="/pro" className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>

        {(forceMfa || mfaRequired) && !enabled && (
          <Card className="border-amber-300/40 bg-amber-500/20 text-amber-50 space-y-1">
            <p className="font-semibold">2FA obligatoire</p>
            <p className="text-sm opacity-90">
              Avant d’ouvrir une fiche QR ou de déclencher une alerte, activez la double authentification.
            </p>
          </Card>
        )}

        <Card className="space-y-4 bg-white text-slate-900">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-slate-700" />
            <h2 className="text-lg font-bold">Double authentification</h2>
          </div>
          <p className="text-sm text-slate-600">
            Utilisez une application d’authentification (Google Authenticator, Authy, etc.).
          </p>

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          ) : enabled ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-emerald-700">2FA actif sur ce compte.</p>
              <Link to="/pro">
                <Button size="sm">Accéder à l’espace pro</Button>
              </Link>
              {!mfaRequired && (
                <Button variant="secondary" size="sm" onClick={() => void removeMfa()} disabled={busy}>
                  Désactiver
                </Button>
              )}
            </div>
          ) : enrollFactorId ? (
            <form onSubmit={confirmEnroll} className="space-y-4">
              {qrCode && (
                <div className="flex justify-center bg-white p-4 rounded-xl border border-slate-200">
                  <img src={qrCode} alt="QR code 2FA" className="w-48 h-48" />
                </div>
              )}
              {secret && (
                <p className="text-xs text-slate-500 break-all">
                  Clé manuelle : <span className="font-mono">{secret}</span>
                </p>
              )}
              <Input
                label="Code à 6 chiffres"
                value={code}
                onChange={e => setCode(e.target.value)}
                inputMode="numeric"
                required
              />
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirmer'}
              </Button>
            </form>
          ) : (
            <Button onClick={() => void startEnroll()} disabled={busy}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Configurer le 2FA'}
            </Button>
          )}

          {error && <p className="text-sm text-red-700">{error}</p>}
          {message && <p className="text-sm text-emerald-700">{message}</p>}
        </Card>
      </div>
    </ProSecoursShell>
  )
}
