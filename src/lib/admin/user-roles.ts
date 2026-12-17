import type { User, UserRole } from '@/types'

export function userRoleLabel(role: string): string {
  switch (role) {
    case 'petsitter':
      return 'Pet-sitter'
    case 'admin':
      return 'Administrateur'
    case 'foster_family':
      return 'Famille d’accueil'
    case 'volunteer':
      return 'Ancien compte bénévole'
    case 'pro_rescue':
      return 'Services de secours'
    case 'partner':
      return 'Partenaire animalier'
    case 'owner':
      return 'Propriétaire d’animaux'
    case 'both':
      return 'Bénévole & famille d’accueil'
    default:
      return role || 'Compte'
  }
}

export function userRoleBadgeVariant(
  role: string,
): 'default' | 'success' | 'warning' | 'danger' | 'info' {
  if (role === 'admin') return 'danger'
  if (role === 'petsitter') return 'info'
  if (role === 'partner') return 'warning'
  if (role === 'pro_rescue') return 'info'
  if (role === 'volunteer') return 'warning'
  if (role === 'foster_family') return 'success'
  return 'success'
}

/** Rôles effectifs : rôle profil + affiliations (partenaire / pet-sitter / secours). */
export function resolveDisplayRoles(
  user: Pick<User, 'id' | 'role'>,
  links: {
    partnerUserIds: Set<string>
    petsitterUserIds: Set<string>
    proUserIds: Set<string>
  },
): UserRole[] {
  const roles = new Set<UserRole>()
  if (user.role) roles.add(user.role)
  if (links.partnerUserIds.has(user.id)) roles.add('partner')
  if (links.petsitterUserIds.has(user.id)) roles.add('petsitter')
  if (links.proUserIds.has(user.id)) roles.add('pro_rescue')
  return [...roles]
}

export type AccountStatus = 'active' | 'pending' | 'suspended'

export function accountStatusLabel(status: AccountStatus): string {
  if (status === 'pending') return 'En attente de validation'
  if (status === 'suspended') return 'Suspendu'
  return 'Actif'
}

export function resolveAccountStatus(
  user: Pick<User, 'role' | 'identityVerified' | 'mustChangePassword'>,
  opts?: { partnerSuspended?: boolean; petsitterVerified?: boolean | null },
): AccountStatus {
  if (opts?.partnerSuspended) return 'suspended'
  if (user.role === 'owner' && !user.identityVerified) return 'pending'
  if (user.role === 'petsitter' && opts?.petsitterVerified === false) return 'pending'
  if (user.mustChangePassword) return 'pending'
  return 'active'
}
