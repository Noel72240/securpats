import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useApp } from '@/contexts/AppContext'

/** Logo bouclier (favicon / icône). */
export const DEFAULT_LOGO_ICON = '/logo-shield.png'
/** Wordmark texte « SécurPats · Protection animale ». */
export const DEFAULT_LOGO_FULL = '/logo-wordmark.png'
export const DEFAULT_LOGO_URL = DEFAULT_LOGO_ICON
export const LOGO_ALT = "SécurPats — Protection animale d'urgence"

type BrandLogoProps = {
  className?: string
  imageClassName?: string
  to?: string
  /** icon = en-tête | full = pied de page / wordmark large */
  variant?: 'icon' | 'full'
  showText?: boolean
}

export function BrandLogo({
  className,
  imageClassName,
  to = '/',
  variant = 'icon',
  showText = true,
}: BrandLogoProps) {
  const { siteSettings } = useApp()
  const siteName = siteSettings.siteName || 'SécurPats'
  const isFull = variant === 'full'

  const content = isFull ? (
    <span className="inline-flex items-center gap-3 min-w-0">
      <img
        src={DEFAULT_LOGO_ICON}
        alt=""
        className={cn('h-10 w-auto sm:h-12 object-contain', imageClassName)}
        decoding="async"
      />
      {showText ? (
        <span className="block leading-tight min-w-0">
          <span className="block text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight">
            {siteName}
          </span>
          <span className="block text-sm text-slate-400 font-medium mt-1">
            Protection animale
          </span>
        </span>
      ) : null}
    </span>
  ) : (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <img
        src={DEFAULT_LOGO_ICON}
        alt=""
        className={cn('h-9 w-auto sm:h-10 object-contain', imageClassName)}
        decoding="async"
      />
      {showText ? (
        <span className="min-w-0 leading-tight">
          <span className="block text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 tracking-tight">
            {siteName}
          </span>
          <span className="hidden sm:block text-xs sm:text-sm text-slate-500 font-medium">
            Protection animale
          </span>
        </span>
      ) : null}
    </span>
  )

  const wrapClass = cn('inline-flex items-center shrink-0', className)

  if (to) {
    return (
      <Link to={to} className={wrapClass} aria-label={LOGO_ALT}>
        {content}
      </Link>
    )
  }

  return <div className={wrapClass}>{content}</div>
}
