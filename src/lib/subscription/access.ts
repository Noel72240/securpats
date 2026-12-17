import type { Invoice, Subscription } from '@/types'
import { isStripeConfigured } from '@/lib/stripe/client'
import { isPetsitterVipStripeConfigured } from '@/lib/stripe/petsitter-vip'

export function isOwnerSubscriptionActive(
  subscription: Subscription | null | undefined,
  ownerId: string | undefined,
  invoices: Invoice[] = [],
): boolean {
  if (!ownerId) return false
  if (!isStripeConfigured()) return true

  if (subscription?.ownerId === ownerId) {
    if (subscription.status === 'active' || subscription.status === 'trialing') {
      // Sans demande d'activation anticipée (false explicite) : accès à la date prévue
      if (
        subscription.earlyActivationRequested === false &&
        subscription.activationScheduledAt
      ) {
        const unlock = new Date(subscription.activationScheduledAt).getTime()
        if (Number.isFinite(unlock) && Date.now() < unlock) return false
      }
      return true
    }
    if (subscription.earlyActivationRequested === false && subscription.activationScheduledAt) {
      return false
    }
  }

  // Facture payée en base = paiement Stripe confirmé
  return invoices.some(i => i.ownerId === ownerId && i.status === 'paid')
}

export function isPetsitterVipActive(
  subscription: Subscription | null | undefined,
  userId: string | undefined,
  _invoices: Invoice[] = [],
): boolean {
  // Accès pet-sitter gratuit pour tout compte pet-sitter connecté
  if (!userId) return false
  void subscription
  void isPetsitterVipStripeConfigured
  return true
}
