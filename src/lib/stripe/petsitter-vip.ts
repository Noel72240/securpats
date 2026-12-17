import { PLAN_PRICES } from '@/types'

/** Compte Pet-Sitter gratuit (legacy id `petsitter_vip` en base). */
export const PETSITTER_VIP_PLAN = {
  id: 'petsitter_vip' as const,
  name: 'Pet-Sitter',
  price: PLAN_PRICES.petsitter_vip,
  priceCents: 0,
  currency: 'eur',
  interval: 'month' as const,
  intervalLabel: '',
  stripePriceId: import.meta.env.VITE_STRIPE_PRICE_PETSITTER_VIP || '',
  description: 'Compte Pet-Sitter 100 % gratuit — sans abonnement',
  isFree: true as const,
}

/** Paiement Stripe désactivé : le compte pet-sitter est gratuit. */
export function isPetsitterVipStripeConfigured() {
  return false
}

export function isPetsitterVipFree() {
  return true
}
