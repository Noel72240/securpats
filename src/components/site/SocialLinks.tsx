import { filledSocialLinks } from '@/lib/site/social'
import type { SiteSettings } from '@/types'
import { cn } from '@/lib/utils'

function SocialIcon({ id }: { id: string }) {
  const common = { viewBox: '0 0 24 24', className: 'w-4 h-4', fill: 'currentColor', 'aria-hidden': true as const }
  if (id === 'facebook') {
    return (
      <svg {...common}>
        <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.6l.4-3H13v-2c0-.6.4-1 1-1z" />
      </svg>
    )
  }
  if (id === 'instagram') {
    return (
      <svg {...common}>
        <path d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm5 5.2A3.8 3.8 0 1 0 15.8 12 3.8 3.8 0 0 0 12 8.2zm0 6.2A2.4 2.4 0 1 1 14.4 12 2.4 2.4 0 0 1 12 14.4zM17.4 6.3a1 1 0 1 0 1 1 1 1 0 0 0-1-1z" />
      </svg>
    )
  }
  if (id === 'linkedin') {
    return (
      <svg {...common}>
        <path d="M6.5 9H4v11h2.5V9zM5.2 4A1.6 1.6 0 1 0 5.2 7.2 1.6 1.6 0 0 0 5.2 4zM20 20h-2.5v-5.6c0-1.9-.7-2.6-1.9-2.6s-2 .9-2 2.7V20H11V9h2.4v1.5A3.3 3.3 0 0 1 16.3 9c2.4 0 3.7 1.5 3.7 4.4V20z" />
      </svg>
    )
  }
  if (id === 'tiktok') {
    return (
      <svg {...common}>
        <path d="M14.5 3c.4 2.6 1.9 4.3 4.5 4.6v2.6c-1.5 0-2.9-.5-4.1-1.3v6.4A5.7 5.7 0 1 1 9.2 9.7v2.7a3 3 0 1 0 2.1 2.9V3h3.2z" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M22 8.2a3 3 0 0 0-2.1-2.1C18.2 5.6 12 5.6 12 5.6s-6.2 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.7.5 7.9.5 7.9.5s6.2 0 7.9-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 22.4 12 31 31 0 0 0 22 8.2zM10 15.2V8.8L15.5 12 10 15.2z" />
    </svg>
  )
}

export function SocialLinks({
  social,
  className,
  iconClassName,
}: {
  social: SiteSettings['social'] | undefined
  className?: string
  iconClassName?: string
}) {
  const links = filledSocialLinks(social)
  if (links.length === 0) return null
  return (
    <ul className={cn('flex flex-wrap items-center gap-2', className)}>
      {links.map((link) => (
        <li key={link.id}>
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={link.label}
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-full border border-current/20 hover:opacity-80 transition-opacity',
              iconClassName,
            )}
          >
            <SocialIcon id={link.id} />
          </a>
        </li>
      ))}
    </ul>
  )
}
