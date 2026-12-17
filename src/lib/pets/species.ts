/** Espèces proposées à l’ajout d’un animal (retour client 03/12/2026). */
export const PET_SPECIES_OPTIONS = [
  { value: 'Chien', label: 'Chien' },
  { value: 'Chat', label: 'Chat' },
  { value: 'Cheval', label: 'Cheval' },
  { value: 'Lapin', label: 'Lapin' },
  { value: 'Furet', label: 'Furet' },
  { value: 'Rongeur', label: 'Rongeur' },
  { value: 'Oiseau', label: 'Oiseau' },
  { value: 'Reptile', label: 'Reptile' },
  { value: 'NAC', label: 'NAC (autre)' },
  { value: 'Autre', label: 'Autre' },
] as const

export type PetSpeciesOption = (typeof PET_SPECIES_OPTIONS)[number]['value']

export function requiresSpeciesDetail(species: string): boolean {
  return species === 'Autre' || species === 'NAC'
}

/** Valeur enregistrée en base : espèce libre si Autre/NAC précisé. */
export function resolveSpeciesForSave(species: string, detail: string): string {
  const d = detail.trim()
  if (requiresSpeciesDetail(species) && d) {
    return species === 'NAC' ? `NAC — ${d}` : d
  }
  return species.trim() || 'Autre'
}

export function splitStoredSpecies(stored: string): { species: string; detail: string } {
  const value = (stored || '').trim()
  if (!value) return { species: 'Chien', detail: '' }
  const known = PET_SPECIES_OPTIONS.find(o => o.value === value)
  if (known) return { species: known.value, detail: '' }
  if (value.startsWith('NAC — ')) {
    return { species: 'NAC', detail: value.slice('NAC — '.length) }
  }
  return { species: 'Autre', detail: value }
}
