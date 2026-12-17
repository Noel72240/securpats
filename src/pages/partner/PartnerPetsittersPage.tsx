import { Navigate } from 'react-router-dom'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { VerifiedPetsittersDirectory } from '@/components/petsitter/VerifiedPetsittersDirectory'
import { useAnimalPartner } from '@/hooks/useAnimalPartner'

export default function PartnerPetsittersPage() {
  const { partner, loading, currentUser } = useAnimalPartner()

  if (loading) {
    return (
      <DashboardLayout variant="partner" title="Pet-sitters">
        <p className="text-sm text-slate-500">Chargement…</p>
      </DashboardLayout>
    )
  }
  if (!currentUser) return <Navigate to="/partenaire/connexion" replace />
  if (!partner) return <Navigate to="/partenaire" replace />

  return (
    <DashboardLayout variant="partner" title="Pet-sitters disponibles">
      <div className="max-w-3xl">
        <VerifiedPetsittersDirectory intro="Calendriers des pet-sitters vérifiés — visibles pour coordonner une prise en charge." />
      </div>
    </DashboardLayout>
  )
}
