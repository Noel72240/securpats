/** Types d’urgence (PDF cliente) — orientent le parcours sans bloquer. */
export const EMERGENCY_SITUATIONS = [
  {
    id: 'hospitalisation',
    label: 'Propriétaire hospitalisé',
    hint: 'Tous les animaux sont potentiellement concernés',
    defaultSelection: 'all' as const,
  },
  {
    id: 'divagation',
    label: 'Animal en divagation',
    hint: 'Sélection de l’animal retrouvé',
    defaultSelection: 'pick' as const,
  },
  {
    id: 'accident',
    label: 'Accident de voiture',
    hint: 'Sélection d’un ou plusieurs animaux',
    defaultSelection: 'pick' as const,
  },
  {
    id: 'incendie',
    label: 'Incendie au domicile',
    hint: 'Affichage immédiat de tous les animaux',
    defaultSelection: 'all' as const,
  },
  {
    id: 'indetermine',
    label: 'Animal impossible à identifier',
    hint: 'Déclaration possible sans sélection précise',
    defaultSelection: 'unknown' as const,
  },
  {
    id: 'autre',
    label: 'Autre urgence',
    hint: 'Décrivez la situation librement',
    defaultSelection: 'pick' as const,
  },
] as const

export type EmergencySituationId = (typeof EMERGENCY_SITUATIONS)[number]['id']
