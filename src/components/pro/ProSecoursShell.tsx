import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, QrCode, Scale, Shield, LayoutDashboard } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useApp } from '@/contexts/AppContext'
import { fetchMyProOrgBrand } from '@/lib/pro/services'
import { defaultBrandForMark, type ProOrgBrand } from '@/lib/pro/branding'
import { ProOrgBrandMark } from '@/components/pro/ProOrgBrandMark'
import { cn } from '@/lib/utils'

export function ProSecoursShell({ children }: { children: React.ReactNode }) {
  const { currentUser, logout } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [brand, setBrand] = useState<ProOrgBrand>(() => ({
    id: '',
    name: 'SécurPats Secours',
    kind: 'autre',
    ...defaultBrandForMark('generic'),
  }))

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const { brand: b } = await fetchMyProOrgBrand()
      if (!cancelled && b) setBrand(b)
    })()
    return () => {
      cancelled = true
    }
  }, [currentUser?.id])

  const onLogout = async () => {
    await logout()
    navigate('/pro/connexion', { replace: true })
  }

  const nav = [
    { to: '/pro', label: 'Accueil', icon: LayoutDashboard },
    { to: '/pro/scan', label: 'Scanner', icon: QrCode },
    { to: '/pro/legal', label: 'Légal', icon: Scale },
    { to: '/pro/securite', label: 'Sécurité', icon: Shield },
  ]

  return (
    <div
      className="min-h-screen text-slate-900"
      style={{
        background: `linear-gradient(165deg, ${brand.brandPrimary} 0%, #0f172a 42%, #020617 100%)`,
      }}
    >
      <header className="sticky top-0 z-30 backdrop-blur-md bg-black/25 border-b border-white/10">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
          <ProOrgBrandMark brand={brand} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-white font-semibold truncate leading-tight">
              {brand.legalDisplayName || brand.name}
            </p>
            <p className="text-white/70 text-xs truncate">
              {currentUser?.firstName} {currentUser?.lastName} · SécurPats Secours
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="p-2 rounded-xl text-white/80 hover:bg-white/10"
            aria-label="Se déconnecter"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 pb-28">{children}</main>

      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-white/10 bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-lg mx-auto grid grid-cols-4 gap-1 px-2 py-2">
          {nav.map(item => {
            const active =
              item.to === '/pro'
                ? location.pathname === '/pro'
                : location.pathname.startsWith(item.to)
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium',
                  active ? 'bg-white text-slate-900' : 'text-white/75 hover:bg-white/10',
                )}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
