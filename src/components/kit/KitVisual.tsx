import { KeyRound, Medal, Package, Sticker, WalletCards } from 'lucide-react'
import { SECURPATS_KIT_ITEMS } from '@/lib/kit/contents'
import { cn } from '@/lib/utils'

const ICONS = [Sticker, Sticker, WalletCards, KeyRound, Medal] as const

type KitVisualProps = {
  className?: string
  compact?: boolean
}

/** Visuel kit SécurPats (en attendant photos fournisseurs). */
export function KitVisual({ className, compact }: KitVisualProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-700 text-white shadow-lg shadow-brand-900/20',
        compact ? 'p-4' : 'p-5 sm:p-6',
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-8 h-44 w-44 rounded-full bg-emerald-300/20 blur-2xl" />

      <div className="relative flex items-start gap-3 mb-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
          <Package className="h-5 w-5" />
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-100">Kit SécurPats</p>
          <p className={cn('font-bold leading-tight', compact ? 'text-base' : 'text-lg')}>
            Supports physiques d’urgence
          </p>
        </div>
      </div>

      <div className={cn('relative grid gap-2', compact ? 'grid-cols-1' : 'sm:grid-cols-2')}>
        {SECURPATS_KIT_ITEMS.map((item, i) => {
          const Icon = ICONS[i] ?? Package
          return (
            <div
              key={item}
              className="flex items-center gap-2.5 rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/15 backdrop-blur-[2px]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700">
                <Icon className="h-4 w-4" />
              </span>
              <span className="text-sm font-medium leading-snug text-white/95">{item}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
