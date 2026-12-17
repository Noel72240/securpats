export const PROTECTION_SITUATIONS = [
  { id: 'accident', label: 'Accident' },
  { id: 'hospital', label: 'Hospitalisation programmée ou imprévue' },
  { id: 'loss_autonomy', label: 'Perte d’autonomie' },
  { id: 'ehpad', label: 'Entrée en maison de retraite ou en EHPAD' },
  { id: 'temporary_incapacity', label: 'Incapacité temporaire de s’occuper de son animal' },
  { id: 'death', label: 'Décès' },
  { id: 'family_isolation', label: 'Isolement familial' },
  { id: 'no_referents', label: 'Absence de référents disponibles' },
  { id: 'financial', label: 'Difficultés financières' },
  { id: 'other', label: 'Autre situation' },
] as const

export type ProtectionSituationId = (typeof PROTECTION_SITUATIONS)[number]['id']

export const PLAN_STATUSES = [
  { id: 'to_complete', label: 'À compléter' },
  { id: 'to_organize', label: 'À organiser' },
  { id: 'request_sent', label: 'Demande envoyée' },
  { id: 'orientation_proposed', label: 'Orientation proposée' },
  { id: 'awaiting_confirmation', label: 'En attente de confirmation' },
  { id: 'solution_confirmed', label: 'Solution confirmée' },
  { id: 'to_update', label: 'À actualiser' },
] as const

export type PlanStatus = (typeof PLAN_STATUSES)[number]['id']

export function planStatusLabel(status: string): string {
  return PLAN_STATUSES.find((s) => s.id === status)?.label || status
}

export const DEATH_SOLUTIONS = [
  { id: 'relative', label: 'Confier mon animal à un proche' },
  { id: 'association', label: 'Confier mon animal à une association' },
  { id: 'foundation', label: 'Confier mon animal à une fondation' },
  { id: 'specialized_structure', label: 'Confier mon animal à une structure d’accueil spécialisée' },
  { id: 'animal_retirement', label: 'Confier mon animal à une maison de retraite animalière' },
  { id: 'equine_boarding', label: 'Prévoir une pension spécialisée pour mon cheval' },
  { id: 'none', label: 'Je n’ai actuellement aucune solution' },
  { id: 'securpats_support', label: 'Je souhaite être accompagné par SecurPats' },
] as const

export const DIRECTORY_TYPES = [
  { id: 'animal_protection_assoc', label: 'Associations de protection animale' },
  { id: 'foundation', label: 'Fondations' },
  { id: 'shelter', label: 'Refuges' },
  { id: 'animal_retirement_home', label: 'Maisons de retraite animalières' },
  { id: 'animal_boarding', label: 'Pensions animalières' },
  { id: 'equine_boarding', label: 'Pensions équines' },
  { id: 'petsitter', label: 'Pet-sitters' },
  { id: 'notary', label: 'Notaires' },
  { id: 'financial_aid', label: 'Organismes d’aide financière' },
  { id: 'isolation_support', label: 'Associations d’aide aux personnes isolées' },
  { id: 'social_support', label: 'Services d’accompagnement social' },
  { id: 'other', label: 'Autres organismes spécialisés' },
] as const

export function directoryTypeLabel(id: string): string {
  return DIRECTORY_TYPES.find((t) => t.id === id)?.label || id
}

export const COMMERCIAL_MESSAGE =
  'Prévoir l’avenir de son animal après son décès, c’est essentiel. Mais qui s’occupera de lui si, demain, vous êtes hospitalisé ? SecurPats vous accompagne dès aujourd’hui pour anticiper les imprévus, organiser les urgences et préparer l’avenir de vos animaux.'

export const LEGAL_DISCLAIMER =
  'Les informations saisies dans SecurPats ne remplacent pas un testament ni un engagement contractuel. Elles ne constituent pas une garantie de prise en charge par un organisme extérieur. Les associations et organismes extérieurs sont des solutions complémentaires et ne remplacent pas l’abonnement SecurPats.'
