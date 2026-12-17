import { Navigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useApp } from '@/contexts/AppContext'
import { fetchMyProProfile } from '@/lib/pro/services'
import { getMfaStatus } from '@/lib/pro/mfa'

/**
 * Force l’activation 2FA pour les comptes pro avec mfa_required
 * avant l’accès aux fiches / alertes (hors page /pro/securite).
 */
export function ProMfaRequiredGate({ children }: { children: React.ReactNode }) {
  const { currentUser, authLoading } = useApp()
  const location = useLocation()
  const [state, setState] = useState<'loading' | 'ok' | 'need_mfa' | 'need_challenge'>('loading')

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (authLoading) return
      if (!currentUser) {
        if (!cancelled) setState('ok')
        return
      }
      if (currentUser.role === 'admin') {
        if (!cancelled) setState('ok')
        return
      }
      if (currentUser.role !== 'pro_rescue') {
        if (!cancelled) setState('ok')
        return
      }
      if (location.pathname.startsWith('/pro/securite') || location.pathname.startsWith('/pro/connexion')) {
        if (!cancelled) setState('ok')
        return
      }

      const [{ profile }, mfa] = await Promise.all([fetchMyProProfile(), getMfaStatus()])
      if (cancelled) return
      if (profile?.mfaRequired) {
        if (!mfa.enabled) {
          setState('need_mfa')
          return
        }
        if (mfa.aal !== 'aal2') {
          setState('need_challenge')
          return
        }
      }
      setState('ok')
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [authLoading, currentUser, location.pathname])

  if (authLoading || state === 'loading') {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-slate-400" />
      </div>
    )
  }

  if (state === 'need_mfa') {
    return <Navigate to="/pro/securite" replace state={{ forceMfa: true }} />
  }

  if (state === 'need_challenge') {
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/pro/connexion?next=${encodeURIComponent(next)}`} replace />
  }

  return <>{children}</>
}
