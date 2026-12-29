import type { User } from '@/types'

export function canAccessPetsitterSpace(user: User | null | undefined): boolean {
  if (!user) return false
  return user.role === 'petsitter' || Boolean(user.accessPetsitter)
}

export function canAccessPartnerSpace(user: User | null | undefined): boolean {
  if (!user) return false
  return user.role === 'partner' || Boolean(user.accessPartner)
}
