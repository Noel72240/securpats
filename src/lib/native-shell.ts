import { App as CapApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { isNativeApp } from '@/lib/platform'
import { refreshSessionOnResume } from '@/lib/supabase/auth'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { initPushNotifications } from '@/lib/push-notifications'

/** Convertit une deep link (securpats://… ou https://…) en chemin app. */
function pathFromDeepLink(url: string): string | null {
  try {
    if (url.startsWith('securpats://')) {
      const rest = url.replace(/^securpats:\/\//, '').replace(/^\/+/, '')
      return `/${rest}`
    }
    const u = new URL(url)
    if (u.hostname.includes('securpats.fr') || u.protocol === 'https:') {
      return u.pathname + u.search + u.hash
    }
  } catch {
    /* ignore */
  }
  return null
}

function navigateInApp(path: string) {
  if (!path.startsWith('/')) path = `/${path}`
  window.location.assign(path)
}

/** Initialise les plugins natifs Capacitor (no-op sur le web). */
export async function initNativeShell() {
  if (!isNativeApp()) return

  try {
    await StatusBar.setStyle({ style: Style.Dark })
    await StatusBar.setBackgroundColor({ color: '#0f766e' })
  } catch {
    /* web / preview */
  }

  CapApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back()
    } else {
      void CapApp.exitApp()
    }
  })

  // Après veille / retour app : rafraîchir le JWT pour éviter une déconnexion
  CapApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive && isSupabaseConfigured()) {
      void refreshSessionOnResume()
    }
  })

  // Retour Stripe / liens externes → fermer Browser + naviguer dans l’app
  CapApp.addListener('appUrlOpen', ({ url }) => {
    const path = pathFromDeepLink(url)
    if (!path) return
    void Browser.close().catch(() => undefined)
    navigateInApp(path)
  })

  void initPushNotifications()

  try {
    await SplashScreen.hide()
  } catch {
    /* optional */
  }
}
