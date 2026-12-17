import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { VerifiedPetsittersDirectory } from '@/components/petsitter/VerifiedPetsittersDirectory'

export default function ProPetsittersPage() {
  return (
    <DashboardLayout variant="pro" title="Pet-sitters disponibles">
      <div className="max-w-3xl">
        <VerifiedPetsittersDirectory intro="Annuaire des pet-sitters vérifiés et de leur calendrier de disponibilités — utile pour une mission d’urgence." />
      </div>
    </DashboardLayout>
  )
}
