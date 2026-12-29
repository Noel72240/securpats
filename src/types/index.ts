export type UserRole = 'owner' | 'petsitter' | 'admin' | 'foster_family' | 'volunteer' | 'pro_rescue' | 'partner'

export type CaregiverKind = 'foster_family' | 'volunteer' | 'both'

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  phone: string
  address?: string
  birthDate?: string
  role: UserRole
  avatar?: string
  createdAt: string
  /** Dernière connexion (profil / Auth), si connue */
  lastSignInAt?: string
  twoFactorEnabled: boolean
  /** Consentement CGU / confidentialité (RGPD art. 7) */
  consentAcceptedAt?: string
  consentVersion?: string
  marketingOptIn?: boolean
  /** QR unique du foyer (fiche famille imprimable) */
  qrToken?: string
  /** True après reset admin : l’utilisateur doit changer son MDP */
  mustChangePassword?: boolean
  /** Canaux de communication privilégiés (propriétaire) */
  communicationChannels?: string[]
  communicationNotes?: string
  /** Pièce d’identité (KYC propriétaire) */
  idDocument?: string
  /** Justificatif de domicile */
  proofOfAddress?: string
  /** Compte activé après validation admin des documents */
  identityVerified?: boolean
  identityVerifiedAt?: string
  /** Consignes d'accès au domicile, communiquées après acceptation d'une mission */
  homeAccessNotes?: string
  /** Accès à l'espace pet-sitter, y compris avec un compte partenaire */
  accessPetsitter?: boolean
  /** Accès à l'espace partenaire animalier, y compris avec un compte pet-sitter */
  accessPartner?: boolean
}

export interface Pet {
  id: string
  ownerId: string
  photo?: string
  /** Photo de profil / corps entier */
  photoProfile?: string
  name: string
  species: string
  breed: string
  sex: 'Mâle' | 'Femelle'
  birthDate: string
  weight: number
  color: string
  /** N° puce / identification officielle */
  identificationNumber: string
  /** Signes distinctifs (tache, oreille, cicatrice…) */
  distinctiveMarks?: string
  /** Identifiant interne SécurPats (SP-01…) */
  spCode?: string
  treatments: string
  allergies: string
  diet: string
  specialInstructions: string
  vetName: string
  vetPhone: string
  vetAddress: string
  qrToken: string
  createdAt: string
}

/** Animal exposé sur le scan QR foyer (données visuelles uniquement). */
export interface PublicOwnerPetSummary {
  id: string
  name: string
  spCode?: string | null
  sex?: string | null
  species?: string | null
  breed?: string | null
  color?: string | null
  ageLabel?: string | null
  distinctiveMarks?: string | null
  photo?: string | null
  photoProfile?: string | null
}

export interface Referent {
  id: string
  ownerId: string
  firstName: string
  lastName: string
  phone: string
  email: string
  address: string
  priority: number
  /** Animaux concernés ; vide = tous */
  petIds?: string[]
}

export type DocumentCategory =
  | 'carnet_sante'
  | 'ordonnance'
  | 'facture'
  | 'assurance'
  | 'directives_anticipees'
  | 'divers'

export interface PetDocument {
  id: string
  ownerId: string
  petId?: string
  name: string
  category: DocumentCategory
  fileName: string
  fileSize: number
  uploadedAt: string
  storagePath?: string
}

export type SubscriptionPlan = 'monthly' | 'yearly' | 'petsitter_vip'
export type SubscriptionStatus = 'active' | 'cancelled' | 'past_due' | 'trialing'

export interface Subscription {
  id: string
  ownerId: string
  plan: SubscriptionPlan
  status: SubscriptionStatus
  price: number
  startDate: string
  renewalDate: string
  autoRenew: boolean
  stripeCustomerId?: string
  stripeSubscriptionId?: string
  /** Demande expresse d'activation avant la fin du délai de rétractation */
  earlyActivationRequested?: boolean
  earlyActivationAt?: string
  cgvVersionAccepted?: string
  /** Activation prévue si pas d'exécution anticipée */
  activationScheduledAt?: string
  serviceActivatedAt?: string
  retractationDeadline?: string
}

export interface Invoice {
  id: string
  ownerId: string
  amount: number
  date: string
  status: 'paid' | 'pending' | 'failed'
  plan: SubscriptionPlan
  stripeInvoiceId?: string
}

export type MissionStatus = 'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled'

export interface Mission {
  id: string
  petId: string
  petName: string
  ownerId: string
  ownerName: string
  petsitterId?: string
  type: 'urgence' | 'garde'
  status: MissionStatus
  description: string
  createdAt: string
  address: string
}

export interface PetSitterProfile {
  id: string
  userId: string
  photo?: string
  bio: string
  phone: string
  email: string
  address: string
  idDocument?: string
  proofOfAddress?: string
  /** Extrait de casier (bulletin n°3) — facultatif, non bloquant */
  criminalRecord?: string
  /** Dispose de l’ACACED */
  hasAcaced?: boolean | null
  transportQuestionnaire?: import('@/lib/pro/transport-questionnaire').TransportQuestionnaire
  verificationStatus?: 'pending' | 'verified' | 'refused'
  refusalReason?: string
  availableDays: string[]
  availableHours: string
  /** Calendrier mensuel (même format que partenaires) */
  availabilityCalendar?: {
    days?: Record<string, { status: 'available' | 'partial' | 'unavailable'; slots?: { start: string; end: string }[]; note?: string }>
  }
  serviceArea: string
  /** Code département FR (ex: 75, 69, 971) */
  departmentCode?: string
  verified: boolean
  /** Consentement RGPD — traitement pièce d'identité */
  idConsentAt?: string
  idConsentVersion?: string
}

/** Profil famille d'accueil / bénévole (espace aidant unifié) */
export interface CaregiverProfile {
  id: string
  userId: string
  kind: CaregiverKind
  photo?: string
  bio: string
  phone: string
  email: string
  address: string
  departmentCode?: string
  birthDate?: string
  postalCode: string
  city: string
  engagementTypes: string[]
  interventionRadiusKm?: number
  canTravel?: boolean | null
  hasVehicle?: boolean | null
  questionnaire: import('@/lib/caregiver/form').CaregiverQuestionnaire
  idDocument?: string
  proofOfAddress?: string
  criminalRecord?: string
  insurance?: string
  housingPhotos: string[]
  outdoorPhotos: string[]
  ownAnimalsPhotos: string[]
  aboutMe: string
  motivation: string
  importantNotes: string
  infoAccuracyAt?: string
  charterAcceptedAt?: string
  contactAuthorizedAt?: string
  confidentialityAcceptedAt?: string
  availableDays: string[]
  availableHours: string
  serviceArea: string
  verified: boolean
  verifiedAt?: string
  verificationNotes: string
}

export interface Activity {
  id: string
  ownerId: string
  type: string
  message: string
  date: string
}

export interface ContactMessage {
  id: string
  name: string
  email: string
  subject: string
  message: string
  date: string
}

export const DOCUMENT_LABELS: Record<DocumentCategory, string> = {
  carnet_sante: 'Carnet de santé',
  ordonnance: 'Ordonnances',
  facture: 'Factures vétérinaires',
  assurance: 'Contrats d\'assurance',
  directives_anticipees: 'Directives anticipées',
  divers: 'Documents divers',
}

/** Sous-titres optionnels affichés sous les cases documents. */
export const DOCUMENT_HINTS: Partial<Record<DocumentCategory, string>> = {
  directives_anticipees: 'En cas de décès du propriétaire — consignes pour vos animaux',
}

export const PLAN_PRICES = {
  monthly: 4.99,
  yearly: 49.99,
  petsitter_vip: 0,
} as const

export interface SiteTestimonial {
  id: string
  name: string
  role: string
  text: string
  avatar: string
}

export type SiteMaintenanceMode = 'development' | 'maintenance'

export interface SiteMaintenanceSettings {
  /** Affiche une bannière sur tout le site */
  enabled: boolean
  /** Type de bannière affichée */
  mode: SiteMaintenanceMode
  /** Message personnalisé sous le titre de la bannière */
  message: string
  /** Bloque les paiements Stripe (checkout) quand la bannière est active */
  blockPayments: boolean
}

export type SitePartner = {
  id: string
  name: string
  description: string
  logoUrl: string
  websiteUrl: string
}

export type SitePartnersSettings = {
  /** Affiche la page et le lien dans le menu */
  enabled: boolean
  title: string
  subtitle: string
  items: SitePartner[]
}

export interface SiteSettings {
  siteName: string
  logoUrl: string
  maintenance: SiteMaintenanceSettings
  contact: {
    email: string
    phone: string
    addressLine1: string
    addressLine2: string
    city: string
    postalCode: string
    country: string
  }
  legal: {
    companyName: string
    legalForm: string
    siret: string
    rcs: string
    vatNumber: string
    capital: string
    directorName: string
    dpoEmail: string
    hostName: string
    hostAddress: string
    dataHostName: string
    dataHostRegion: string
    mediatorName: string
    mediatorUrl: string
  }
  home: {
    badge: string
    title: string
    titleHighlight: string
    subtitle: string
    heroImage: string
    heroImageAlt: string
    ctaTitle: string
    ctaSubtitle: string
    /** Affiche la section vidéo sur l'accueil */
    videoEnabled: boolean
    videoTitle: string
    /** URL YouTube, Vimeo ou fichier .mp4 */
    videoUrl: string
  }
  /** Section « L'histoire de SécurPats » (page d'accueil) */
  founder: {
    eyebrow: string
    title: string
    name: string
    role: string
    photoUrl: string
    photoAlt: string
    paragraphs: string[]
  }
  footer: {
    description: string
  }
  social: {
    facebook: string
    instagram: string
    linkedin: string
    tiktok: string
    youtube: string
  }
  testimonials: SiteTestimonial[]
  partners: SitePartnersSettings
}
