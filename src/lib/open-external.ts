import { Browser } from '@capacitor/browser'
import { isNativeApp } from '@/lib/platform'

/**
 * Ouvre une URL externe (Stripe Checkout, portail…).
 * Sur native : navigateur Capacitor (gratuit) pour ne pas casser la WebView.
 * Sur web : navigation classique.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return
  if (isNativeApp()) {
    await Browser.open({ url, presentationStyle: 'popover' })
    return
  }
  window.location.href = url
}

/** Origine de retour après paiement — schéma custom sur native (gratuit, sans SaaS). */
export function checkoutReturnBase(): string {
  if (isNativeApp()) return 'securpats://'
  const fromEnv = (import.meta.env.VITE_APP_URL || '').replace(/\/$/, '')
  if (fromEnv) return `${fromEnv}/`
  if (typeof window !== 'undefined') return `${window.location.origin}/`
  return 'https://www.securpats.fr/'
}
