import { useEffect, useState } from 'react'
import { Loader2, PawPrint } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { PublicQrLanding } from '@/components/emergency/PublicQrLanding'
import { ProRescueFiche } from '@/components/emergency/ProRescueFiche'
import { getSupabaseSafe, isSupabaseConfigured } from '@/lib/supabase/client'
import { useApp } from '@/contexts/AppContext'
import { fetchProPetRescue, type ProPetRescue } from '@/lib/pro/services'

export default function RescuePage() {
  const { token } = useParams()
  const { currentUser, authLoading } = useApp()
  const [loading, setLoading] = useState(true)
  const [recognized, setRecognized] = useState(false)
  const [displayName, setDisplayName] = useState<string | undefined>()
  const [proData, setProData] = useState<ProPetRescue | null>(null)
  const [proError, setProError] = useState('')

  const isPro =
    !authLoading &&
    Boolean(currentUser) &&
    (currentUser?.role === 'pro_rescue' || currentUser?.role === 'admin')

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!token) {
        setLoading(false)
        return
      }

      if (!isSupabaseConfigured()) {
        setRecognized(true)
        setDisplayName(undefined)
        setLoading(false)
        return
      }

      const supabase = getSupabaseSafe()
      if (!supabase) {
        setLoading(false)
        return
      }

      if (isPro) {
        const { data, error } = await fetchProPetRescue(token)
        if (cancelled) return
        if (data) {
          setProData(data)
          setRecognized(true)
        } else {
          setProError(error || 'Fiche inaccessible')
          setRecognized(false)
        }
        setLoading(false)
        return
      }

      const { data, error } = await supabase.rpc('get_public_pet_qr_summary', { token })
      if (cancelled) return

      if (error || !data || (Array.isArray(data) && data.length === 0)) {
        setRecognized(false)
      } else {
        const row = Array.isArray(data) ? data[0] : data
        setRecognized(Boolean(row?.recognized))
        setDisplayName(row?.display_name || undefined)
      }
      setLoading(false)
    }

    if (authLoading) return
    void load()
    return () => {
      cancelled = true
    }
  }, [token, isPro, authLoading])

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-brand-500 animate-spin" />
      </div>
    )
  }

  if (isPro && proData) {
    return <ProRescueFiche kind="pet" data={proData} />
  }

  if (isPro && proError) {
    const needsMfa = /2FA|deux facteurs|aal2/i.test(proError)
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center max-w-md space-y-3">
          <PawPrint className="w-16 h-16 text-slate-300 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Accès pro impossible</h1>
          <p className="text-slate-500">{proError}</p>
          <p className="text-sm text-slate-500">
            {needsMfa ? (
              <>
                Activez la double authentification :{' '}
                <Link to="/pro/securite" className="underline text-brand-700">/pro/securite</Link>
              </>
            ) : (
              <>
                Compte non validé ? Vérifiez votre habilitation dans{' '}
                <Link to="/pro" className="underline text-brand-700">l’espace pro</Link>.
              </>
            )}
          </p>
        </div>
      </div>
    )
  }

  if (!recognized) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center">
          <PawPrint className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-900">QR non reconnu</h1>
          <p className="text-slate-500 mt-2">Ce code n&apos;est pas associé à un animal SécurPats.</p>
        </div>
      </div>
    )
  }

  return (
    <PublicQrLanding
      kind="pet"
      displayName={displayName}
      reportPath={`/secours/${token}/signalement`}
    />
  )
}
