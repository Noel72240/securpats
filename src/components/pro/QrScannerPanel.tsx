import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, Loader2, Square } from 'lucide-react'
import { Button } from '@/components/ui/Button'

type Props = {
  onDetected: (raw: string) => void
  disabled?: boolean
}

export function QrScannerPanel({ onDetected, disabled }: Props) {
  const hostId = useId().replace(/:/g, '')
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const handledRef = useRef(false)

  const stop = async () => {
    const scanner = scannerRef.current
    scannerRef.current = null
    setRunning(false)
    if (!scanner) return
    try {
      if (scanner.isScanning) await scanner.stop()
      await scanner.clear()
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    return () => {
      void stop()
    }
  }, [])

  const start = async () => {
    if (disabled || starting || running) return
    setStarting(true)
    setError('')
    handledRef.current = false
    try {
      await stop()
      const scanner = new Html5Qrcode(hostId)
      scannerRef.current = scanner
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 8,
          qrbox: { width: 260, height: 260 },
          aspectRatio: 1,
        },
        decoded => {
          if (handledRef.current) return
          handledRef.current = true
          void stop().then(() => onDetected(decoded))
        },
        () => undefined,
      )
      setRunning(true)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Caméra indisponible. Autorisez l’accès caméra ou collez le lien QR.',
      )
      await stop()
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="space-y-3">
      <div
        id={hostId}
        className="overflow-hidden rounded-2xl bg-black/40 min-h-[280px] border border-white/15"
      />
      {error && (
        <p className="text-sm text-amber-100 bg-amber-950/40 border border-amber-400/30 rounded-xl px-3 py-2">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        {!running ? (
          <Button
            type="button"
            className="flex-1"
            disabled={disabled || starting}
            icon={starting ? Loader2 : Camera}
            onClick={() => void start()}
          >
            {starting ? 'Ouverture caméra…' : 'Activer le scan'}
          </Button>
        ) : (
          <Button type="button" className="flex-1" variant="secondary" icon={Square} onClick={() => void stop()}>
            Arrêter
          </Button>
        )}
      </div>
    </div>
  )
}
