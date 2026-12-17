import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { ProSecoursShell } from '@/components/pro/ProSecoursShell'
import { QrScannerPanel } from '@/components/pro/QrScannerPanel'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { parseProQrInput } from '@/lib/pro/services'

export default function ProScanPage() {
  const navigate = useNavigate()
  const [manual, setManual] = useState('')
  const [error, setError] = useState('')

  const openRaw = (raw: string) => {
    setError('')
    const parsed = parseProQrInput(raw)
    if (!parsed) {
      setError('QR non reconnu. Attendu : lien /secours/… ou /famille/…')
      return
    }
    navigate(parsed.kind === 'owner' ? `/famille/${parsed.token}` : `/secours/${parsed.token}`)
  }

  return (
    <ProSecoursShell>
      <div className="space-y-5 text-white">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Scanner un QR</h1>
          <p className="text-white/75 text-sm mt-1">
            Pointez la caméra vers le QR animal ou foyer. Consultation journalisée.
          </p>
        </div>

        <QrScannerPanel onDetected={openRaw} />

        <div className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-3">
          <p className="text-sm font-medium text-white/90">Ou coller le lien</p>
          <Input
            label="Lien / token"
            value={manual}
            onChange={e => setManual(e.target.value)}
            placeholder="https://www.securpats.fr/secours/…"
            className="bg-white"
          />
          <Button
            type="button"
            className="w-full"
            icon={ExternalLink}
            disabled={!manual.trim()}
            onClick={() => openRaw(manual)}
          >
            Ouvrir la fiche
          </Button>
          {error && <p className="text-sm text-amber-200">{error}</p>}
        </div>
      </div>
    </ProSecoursShell>
  )
}
