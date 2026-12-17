import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Flag, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Urgence114Notice } from '@/components/a11y/Urgence114Notice'
import { apiUrl } from '@/lib/platform'
import { EMERGENCY_SITUATIONS } from '@/lib/emergency/situations'

const MOTIFS = EMERGENCY_SITUATIONS.map(s => s.label)

function getOrCreateDeviceId(): string {
  try {
    const key = 'securpats_device_id'
    const existing = localStorage.getItem(key)
    if (existing) return existing
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(key, id)
    return id
  } catch {
    return 'unknown'
  }
}

type Step = 'form' | 'done'

/**
 * Signalement public QR — email + anti-abus, pas d'alerte auto.
 */
export default function PublicSignalementPage() {
  const { token } = useParams()
  const [searchParams] = useSearchParams()
  const kind = useMemo(() => {
    if (typeof window === 'undefined') return 'pet' as const
    return window.location.pathname.startsWith('/famille/') ? 'owner' : 'pet'
  }, [])

  const backPath = kind === 'owner' ? `/famille/${token}` : `/secours/${token}`

  const initialMotif = useMemo(() => {
    const sit = searchParams.get('situation')
    const match = EMERGENCY_SITUATIONS.find(s => s.id === sit)
    return match?.label ?? ''
  }, [searchParams])

  const petsSelectionNote = useMemo(() => {
    const pets = searchParams.get('pets')
    if (!pets) return ''
    if (pets === 'all') return 'Animaux sélectionnés : tous.'
    if (pets === 'unknown') return 'Animaux sélectionnés : identification impossible.'
    return `Animaux sélectionnés (ids) : ${pets}.`
  }, [searchParams])

  const [step, setStep] = useState<Step>('form')
  const [motif, setMotif] = useState<string>(initialMotif)
  const [details, setDetails] = useState(petsSelectionNote)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const startSignalement = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!motif) {
      setError('Choisissez un motif.')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Indiquez un email de contact.')
      return
    }
    if (!token) {
      setError('QR invalide.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(apiUrl('/api/emergency/alert'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start-signalement',
          tokenType: kind,
          qrToken: token,
          motif,
          details,
          email,
          phone: phone.trim() || undefined,
          deviceId: getOrCreateDeviceId(),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.signalementId) {
        throw new Error(data.error || 'Envoi impossible')
      }
      setStep('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur réseau')
    } finally {
      setSubmitting(false)
    }
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3">
          <ShieldCheck className="w-12 h-12 text-brand-600 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Signalement enregistré</h1>
          <p className="text-sm text-slate-600">
            Un accusé de réception a été envoyé par email. Le signalement est classé « à vérifier ».
            Aucune alerte automatique n&apos;a été envoyée aux référents.
          </p>
          <Link to={backPath}>
            <Button variant="outline" className="w-full" icon={ArrowLeft}>
              Retour
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="bg-brand-700 text-white py-4 px-4">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Flag className="w-6 h-6 flex-shrink-0" />
          <div>
            <p className="font-bold">Signaler une situation</p>
            <p className="text-sm text-brand-100">Sans déclenchement automatique d&apos;alerte</p>
          </div>
        </div>
      </div>

      <form onSubmit={startSignalement} className="max-w-lg mx-auto p-4 space-y-4">
        <Link to={backPath} className="inline-flex items-center gap-1 text-sm text-brand-700 font-medium">
          <ArrowLeft className="w-4 h-4" aria-hidden /> Retour au QR
        </Link>

        <Urgence114Notice />

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <label className="block text-sm font-medium text-slate-700">Motif</label>
          <div className="space-y-2">
            {MOTIFS.map(m => (
              <label
                key={m}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                  motif === m ? 'border-brand-500 bg-brand-50' : 'border-slate-200'
                }`}
              >
                <input
                  type="radio"
                  name="motif"
                  value={m}
                  checked={motif === m}
                  onChange={() => setMotif(m)}
                  className="text-brand-600"
                />
                <span className="text-sm text-slate-800">{m}</span>
              </label>
            ))}
          </div>

          <Textarea
            label="Informations utiles (sans détail sensible inutile)"
            placeholder="Ex. : animal visible depuis la rue, propriétaire absent depuis…"
            value={details}
            onChange={e => setDetails(e.target.value)}
            rows={4}
          />

          <Input
            label="Votre email"
            type="email"
            autoComplete="email"
            placeholder="vous@exemple.fr"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />

          <Input
            label="Téléphone (optionnel)"
            type="tel"
            placeholder="06…"
            value={phone}
            onChange={e => setPhone(e.target.value)}
          />

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg p-3">{error}</p>
          )}

          <Button type="submit" className="w-full" loading={submitting} icon={Flag}>
            Envoyer le signalement
          </Button>

          <p className="text-xs text-slate-500 text-center">
            Urgence humaine : composez le 18 ou le 112. SécurPats n&apos;est pas un service de secours.
          </p>
        </div>
      </form>
    </div>
  )
}
