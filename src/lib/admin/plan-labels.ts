import type { SubscriptionPlan } from '@/types'

export { userRoleLabel, userRoleBadgeVariant } from '@/lib/admin/user-roles'

export function subscriptionPlanLabel(plan: SubscriptionPlan): string {
  if (plan === 'petsitter_vip') return 'Pet-Sitter'
  if (plan === 'yearly') return 'Propriétaire annuel'
  return 'Propriétaire mensuel'
}

export function subscriptionPlanVariant(plan: SubscriptionPlan): 'info' | 'success' | 'default' {
  if (plan === 'petsitter_vip') return 'info'
  if (plan === 'yearly') return 'success'
  return 'default'
}
