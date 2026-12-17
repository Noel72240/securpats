import { resolveBrandAsset, type ProOrgBrand } from '@/lib/pro/branding'
import { cn } from '@/lib/utils'

type Props = {
  brand: Pick<ProOrgBrand, 'logoUrl' | 'logoAuthorized' | 'logoMark' | 'legalDisplayName' | 'name'>
  size?: 'sm' | 'md' | 'lg' | 'hero'
  showCaption?: boolean
  className?: string
}

const sizeClass = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  hero: 'w-28 h-28 sm:w-32 sm:h-32',
} as const

export function ProOrgBrandMark({ brand, size = 'md', showCaption = false, className }: Props) {
  const asset = resolveBrandAsset(brand)
  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <img
        src={asset.src}
        alt={brand.legalDisplayName || brand.name}
        className={cn(sizeClass[size], 'rounded-2xl shadow-lg object-cover ring-1 ring-black/10')}
      />
      {showCaption && (
        <div className="text-center max-w-[16rem]">
          <p className="text-sm font-semibold text-slate-900 leading-tight">
            {brand.legalDisplayName || brand.name}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            {asset.isOfficialLogo
              ? 'Logo institutionnel affiché sous autorisation écrite du service.'
              : 'Marque partenaire SécurPats — logo officiel non encore autorisé.'}
          </p>
        </div>
      )}
    </div>
  )
}
