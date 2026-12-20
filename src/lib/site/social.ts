import type { SiteSettings } from '@/types'

export const SOCIAL_NETWORKS = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
] as const

export type SocialNetworkId = (typeof SOCIAL_NETWORKS)[number]['id']

export type SiteSocialSettings = Record<SocialNetworkId, string>

export const emptySiteSocial: SiteSocialSettings = {
  facebook: '',
  instagram: '',
  linkedin: '',
  tiktok: '',
  youtube: '',
}

export function normalizeSocialUrl(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(withProtocol)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return url.toString()
  } catch {
    return ''
  }
}

export function filledSocialLinks(social: SiteSettings['social'] | undefined) {
  const source = { ...emptySiteSocial, ...social }
  return SOCIAL_NETWORKS.flatMap((network) => {
    const href = normalizeSocialUrl(source[network.id] || '')
    return href ? [{ ...network, href }] : []
  })
}
