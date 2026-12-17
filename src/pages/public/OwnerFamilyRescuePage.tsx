import { useEffect, useState } from 'react'
import { Loader2, PawPrint } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { PublicQrLanding } from '@/components/emergency/PublicQrLanding'
import { ProRescueFiche } from '@/components/emergency/ProRescueFiche'
import { getSupabaseSafe, isSupabaseConfigured } from '@/lib/supabase/client'
import { useApp } from '@/contexts/AppContext'
import { fetchProOwnerRescue, type ProAdvanceDirectives } from '@/lib/pro/services'
import type { OwnerRescueBundle } from '@/lib/supabase/services'
import type { PublicOwnerPetSummary } from '@/types'

export default function OwnerFamilyRescuePage() {
  const { token } = useParams()
  const { currentUser, authLoading } = useApp()
  const [loading, setLoading] = useState(true)
  const [recognized, setRecognized] = useState(false)
  const [petsCount, setPetsCount] = useState<number | undefined>()
  const [publicPets, setPublicPets] = useState<PublicOwnerPetSummary[]>([])
  const [proBundle, setProBundle] = useState<{
    bundle: OwnerRescueBundle
    can_trigger_alert: boolean
    advance_directives?: ProAdvanceDirectives | null
  } | null>(null)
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
        setPetsCount(undefined)
        setPublicPets([])
        setLoading(false)
        return
      }

      const supabase = getSupabaseSafe()
      if (!supabase) {
        setLoading(false)
        return
      }

      if (isPro) {
        const { data, error } = await fetchProOwnerRescue(token)
        if (cancelled) return
        if (data?.bundle) {
          setProBundle({
            bundle: data.bundle as OwnerRescueBundle,
            can_trigger_alert: Boolean(data.can_trigger_alert),
            advance_directives: data.advance_directives ?? null,
          })
          setRecognized(true)
        } else {
          setProError(error || 'Fiche inaccessible')
          setRecognized(false)
        }
        setLoading(false)
        return
      }

      const { data, error } = await supabase.rpc('get_public_owner_qr_summary', { token })
      if (cancelled) return

      if (error || !data || (Array.isArray(data) && data.length === 0)) {
        setRecognized(false)
        setPublicPets([])
      } else {
        const row = Array.isArray(data) ? data[0] : data
        setRecognized(Boolean(row?.recognized))
        setPetsCount(typeof row?.pets_count === 'number' ? row.pets_count : undefined)
        const rawPets = row?.pets
        setPublicPets(Array.isArray(rawPets) ? (rawPets as unknown as PublicOwnerPetSummary[]) : [])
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

  if (isPro && proBundle && token) {
    return <ProRescueFiche kind="owner" data={proBundle} qrToken={token} />
  }

  if (isPro && proError) {
    const needsMfa = /2FA|deux facteurs|aal2/i.test(proError)
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center max-w-md space-y-3">
          <PawPrint className="w-16 h-16 text-slate-300 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Accès pro impossible</h1>
          <p className="text-slate-500">{proError}</p>
          <Link to={needsMfa ? '/pro/securite' : '/pro'} className="underline text-brand-700 text-sm">
            {needsMfa ? 'Activer le 2FA' : 'Espace pro'}
          </Link>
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
          <p className="text-slate-500 mt-2">Ce code n&apos;est pas associé à un foyer SécurPats.</p>
        </div>
      </div>
    )
  }

  return (
    <PublicQrLanding
      kind="owner"
      petsCount={petsCount}
      pets={publicPets}
      reportPath={`/famille/${token}/signalement`}
    />
  )
}
