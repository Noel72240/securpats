import { useApp } from '@/contexts/AppContext'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'

/** Boutique dans le chrome app si connecté, sinon site public. */
export function ShopShell({
  children,
  title = 'Boutique',
}: {
  children: React.ReactNode
  title?: string
}) {
  const { currentUser } = useApp()

  if (currentUser?.role === 'owner') {
    return <DashboardLayout variant="owner" title={title}>{children}</DashboardLayout>
  }
  if (currentUser?.role === 'petsitter') {
    return <DashboardLayout variant="petsitter" title={title}>{children}</DashboardLayout>
  }
  if (currentUser?.role === 'foster_family') {
    return <DashboardLayout variant="foster" title={title}>{children}</DashboardLayout>
  }
  if (currentUser?.role === 'volunteer') {
    return <DashboardLayout variant="foster" title={title}>{children}</DashboardLayout>
  }

  return <PublicLayout>{children}</PublicLayout>
}
