import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle, Clock, Loader2, PawPrint, Shield, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { confirmEmergency, fetchConfirmPreview, respondEmergency, type ConfirmPreview } from '@/lib/emergency/alert'

type DoneKind = 'available' | 'later' | 'unavailable'

export default function EmergencyConfirmPage() {
  const { token } = useParams()
  const [preview, setPreview] = useState<ConfirmPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<DoneKind | null>(null)
  const [confirmedBy, setConfirmedBy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    fetchConfirmPreview(token).then(data => {
      setPreview(data)
      if (data?.alert_confirmed || data?.already_confirmed) {
        setDone('available')
        setConfirmedBy(data.confirmed_by || `${data.referent_first_name} ${data.referent_last_name}`.trim())
      } else if (data?.response_status === 'later') {
        setDone('later')
      } else if (data?.response_status === 'unavailable') {
        setDone('unavailable')
      }
      setLoading(false)
    })
  }, [token])

  const handleAvailable = async () => {
    if (!token) return
    setBusy(true)
    setError('')
    const result = await confirmEmergency(token) as {
      ok?: boolean
      error?: string
      confirmedBy?: string
    }
    setBusy(false)
    if (!result.ok) {
      setError(result.error || 'Confirmation impossible')
      return
    }
    setDone('available')
    setConfirmedBy(result.confirmedBy || '')
  }

  const handleRespond = async (status: 'later' | 'unavailable') => {
    if (!token) return
    setBusy(true)
    setError('')
    const result = await respondEmergency(token, status)
    setBusy(false)
    if (!result.ok) {
      setError(result.error || 'Enregistrement impossible')
      return
    }
    setDone(status)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-brand-500 animate-spin" />
      </div>
    )
  }

  if (!preview) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center">
          <PawPrint className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-900">Lien invalide</h1>
          <p className="text-slate-500 mt-2">Ce lien de confirmation n&apos;existe pas ou a expiré.</p>
        </div>
      </div>
    )
  }

  const referentName = `${preview.referent_first_name} ${preview.referent_last_name}`.trim()

  return (
    <div className="min-h-screen bg-gradient-to-b from-red-50 to-white">
      <div className="bg-red-600 text-white py-4 px-4">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Shield className="w-6 h-6 flex-shrink-0" />
          <div>
            <p className="font-bold">SÉCURPATS — ESPACE RÉFÉRENT</p>
            <p className="text-sm text-red-100">Urgence animale</p>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto p-4">
        {done ? (
          <div className="bg-white rounded-2xl shadow-sm border border-emerald-200 p-6 text-center space-y-4">
            {done === 'available' ? (
              <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto" />
            ) : done === 'later' ? (
              <Clock className="w-16 h-16 text-amber-500 mx-auto" />
            ) : (
              <XCircle className="w-16 h-16 text-slate-400 mx-auto" />
            )}
            <h1 className="text-xl font-bold text-slate-900">
              {done === 'available'
                ? preview.alert_confirmed && !preview.already_confirmed
                  ? 'Procédure d\'urgence activée'
                  : 'Confirmation enregistrée'
                : done === 'later'
                  ? 'Disponibilité différée enregistrée'
                  : 'Indisponibilité enregistrée'}
            </h1>
            <p className="text-slate-600">
              {done === 'available'
                ? confirmedBy
                  ? `${confirmedBy} a confirmé la prise en charge de ${preview.pet_name}.`
                  : `Prise en charge confirmée pour ${preview.pet_name}.`
                : done === 'later'
                  ? `Merci ${preview.referent_first_name}. Les autres référents restent sollicités pour ${preview.pet_name}.`
                  : `Merci ${preview.referent_first_name}. Votre réponse a été notée pour ${preview.pet_name}.`}
            </p>
            {done === 'available' && token ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  Les informations de la fiche de secours sont aussi envoyées par e-mail.
                </p>
                <Link
                  to={`/urgence/fiche/${token}`}
                  className="inline-flex w-full items-center justify-center rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700"
                >
                  Voir la fiche de secours
                </Link>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-red-200 p-6 space-y-5">
            <div className="rounded-xl border border-slate-200 p-4 space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Alerte SécurPats</p>
              <p className="text-sm text-slate-600">Un propriétaire vous a désigné comme référent d&apos;urgence.</p>
              <h1 className="text-xl font-bold text-slate-900 pt-1">Urgence pour {preview.pet_name}</h1>
              <p className="text-sm text-slate-500">Bonjour {preview.referent_first_name},</p>
            </div>

            {preview.description && (
              <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-sm text-red-900">
                <p className="font-semibold mb-1">Situation signalée</p>
                <p>{preview.description}</p>
              </div>
            )}

            <p className="text-sm text-slate-600">
              Choisissez votre disponibilité. Seule la confirmation « Je peux intervenir » déclenche la procédure complète.
            </p>

            {error && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>
            )}

            <div className="space-y-3">
              <Button
                className="w-full !bg-emerald-600 hover:!bg-emerald-700"
                size="lg"
                icon={busy ? Loader2 : CheckCircle}
                loading={busy}
                onClick={() => void handleAvailable()}
              >
                Je peux intervenir
              </Button>
              <Button
                className="w-full"
                variant="outline"
                size="lg"
                icon={Clock}
                disabled={busy}
                onClick={() => void handleRespond('later')}
              >
                Je peux intervenir plus tard
              </Button>
              <Button
                className="w-full"
                variant="outline"
                size="lg"
                icon={XCircle}
                disabled={busy}
                onClick={() => void handleRespond('unavailable')}
              >
                Je ne suis pas disponible
              </Button>
            </div>

            <div className="flex items-start gap-2 text-xs text-slate-500">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>Référent : {referentName} · SécurPats</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
