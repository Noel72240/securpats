import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'

/** Bandeau hors-ligne — API navigateur gratuite, sans service tiers. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )

  useEffect(() => {
    const goOffline = () => setOffline(true)
    const goOnline = () => setOffline(false)
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  if (!offline) return null

  return (
    <div
      role="status"
      className="bg-amber-600 text-white text-center text-sm font-medium px-3 py-2 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      Hors ligne — les alertes et envois peuvent échouer. Vérifiez votre connexion.
    </div>
  )
}
