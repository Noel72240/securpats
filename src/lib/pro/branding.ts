export type ProBrandMark = 'sdis' | 'gendarmerie' | 'generic'

export type ProOrgBrand = {
  id: string
  name: string
  kind: string
  legalDisplayName: string
  logoUrl: string | null
  logoMark: ProBrandMark
  brandPrimary: string
  brandSecondary: string
  logoAuthorized: boolean
  logoAuthorizationRef: string | null
}

export function normalizeBrandMark(raw: string | null | undefined, kind?: string): ProBrandMark {
  const v = String(raw || kind || '').toLowerCase()
  if (v.includes('sdis')) return 'sdis'
  if (v.includes('gendarmerie') || v === 'gend') return 'gendarmerie'
  return 'generic'
}

export function defaultBrandForMark(mark: ProBrandMark): Pick<
  ProOrgBrand,
  'legalDisplayName' | 'logoMark' | 'brandPrimary' | 'brandSecondary' | 'logoUrl' | 'logoAuthorized' | 'logoAuthorizationRef'
> {
  if (mark === 'sdis') {
    return {
      legalDisplayName: 'SDIS — partenaire SécurPats Secours',
      logoMark: 'sdis',
      brandPrimary: '#B91C1C',
      brandSecondary: '#F59E0B',
      logoUrl: null,
      logoAuthorized: false,
      logoAuthorizationRef: null,
    }
  }
  if (mark === 'gendarmerie') {
    return {
      legalDisplayName: 'Gendarmerie — partenaire SécurPats Secours',
      logoMark: 'gendarmerie',
      brandPrimary: '#1E3A8A',
      brandSecondary: '#E2E8F0',
      logoUrl: null,
      logoAuthorized: false,
      logoAuthorizationRef: null,
    }
  }
  return {
    legalDisplayName: 'Professionnel habilité SécurPats',
    logoMark: 'generic',
    brandPrimary: '#0F172A',
    brandSecondary: '#94A3B8',
    logoUrl: null,
    logoAuthorized: false,
    logoAuthorizationRef: null,
  }
}

/** Marque visuelle affichable : logo officiel seulement si autorisé, sinon marque partenaire. */
export function resolveBrandAsset(brand: Pick<ProOrgBrand, 'logoUrl' | 'logoAuthorized' | 'logoMark'>): {
  src: string
  isOfficialLogo: boolean
  mark: ProBrandMark
} {
  if (brand.logoAuthorized && brand.logoUrl) {
    return { src: brand.logoUrl, isOfficialLogo: true, mark: brand.logoMark }
  }
  const mark = brand.logoMark || 'generic'
  if (mark === 'sdis') return { src: '/pro-brands/sdis.svg', isOfficialLogo: false, mark }
  if (mark === 'gendarmerie') return { src: '/pro-brands/gendarmerie.svg', isOfficialLogo: false, mark }
  return { src: '/pro-brands/generic.svg', isOfficialLogo: false, mark: 'generic' }
}

export const PRO_LEGAL_SHORT = {
  notOfficialApp:
    'SécurPats Secours est une application privée éditée par SécurPats. Elle n’est pas une application officielle de l’État, du ministère de l’Intérieur, d’un SDIS ou de la Gendarmerie nationale.',
  logoRule:
    'Les emblèmes et logos institutionnels (État, SDIS, Gendarmerie) ne sont affichés qu’après autorisation écrite du service compétent. À défaut, une marque partenaire SécurPats est utilisée.',
  purpose:
    'Finalité : consultation contrôlée des fiches animaux / foyers et déclenchement d’alertes référents en situation d’urgence animale, par personnels habilités.',
  logging:
    'Chaque consultation et action pro est journalisée (horodatage, identifiant pro, QR consulté) pour audit et sécurité.',
} as const
