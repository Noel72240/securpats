import { useCallback, useEffect, useState } from 'react'
import { useApp } from '@/contexts/AppContext'
import { fetchMyAnimalPartner, updatePartnerProfile, type PartnerProfilePatch } from '@/lib/partner/api'
import type { AnimalPartner } from '@/lib/partner/types'

export function useAnimalPartner() {
  const { currentUser, authLoading } = useApp()
  const [partner, setPartner] = useState<AnimalPartner | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!currentUser?.id) {
      setPartner(null)
      setLoading(false)
      return
    }
    setLoading(true)
    const res = await fetchMyAnimalPartner(currentUser.id)
    setPartner(res.partner)
    setError(res.error)
    setLoading(false)
  }, [currentUser?.id])

  useEffect(() => {
    if (authLoading) return
    void refresh()
  }, [authLoading, refresh])

  const save = useCallback(
    async (patch: PartnerProfilePatch) => {
      if (!partner) return 'Fiche partenaire introuvable'
      const res = await updatePartnerProfile(partner.id, patch)
      if (res.error) return res.error
      if (res.partner) setPartner(res.partner)
      return null
    },
    [partner],
  )

  return { partner, loading: loading || authLoading, error, refresh, save, currentUser }
}
