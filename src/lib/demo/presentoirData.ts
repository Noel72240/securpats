import type { DocumentCategory, Pet, PetDocument, Referent, User } from '@/types'
import { publicAppOrigin } from '@/lib/platform'

export const PRESENTOIR_PATH = '/presentoir'

export function getPresentoirUrl(): string {
  return `${publicAppOrigin()}${PRESENTOIR_PATH}`
}

export const DEMO_OWNER: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'phone' | 'address' | 'role'> = {
  id: 'demo-owner-presentoir',
  firstName: 'Camille',
  lastName: 'Martin',
  email: 'camille.demo@securpats.fr',
  phone: '06 12 34 56 78',
  address: 'Le Mans (72)',
  role: 'owner',
}

export const DEMO_PETS: Pet[] = [
  {
    id: 'demo-pet-luna',
    ownerId: DEMO_OWNER.id,
    photo: 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=400&h=400&fit=crop&q=80',
    name: 'Luna',
    species: 'Chien',
    breed: 'Border Collie',
    sex: 'Femelle',
    birthDate: '2020-04-12',
    weight: 16.5,
    color: 'Noir et blanc',
    identificationNumber: '250269999999999',
    treatments: 'Antiparasitaire mensuel (NexGard)',
    allergies: 'Poulet',
    diet: 'Croquettes hypoallergéniques — 250 g/jour',
    specialInstructions: 'Très peureuse des orages. A besoin de sa couverture bleue.',
    vetName: 'Dr. Moreau — Clinique Vet72',
    vetPhone: '02 43 00 00 00',
    vetAddress: 'Le Mans',
    qrToken: 'demo-luna-presentoir',
    createdAt: '2024-01-10T10:00:00.000Z',
  },
  {
    id: 'demo-pet-milo',
    ownerId: DEMO_OWNER.id,
    photo: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=400&h=400&fit=crop&q=80',
    name: 'Milo',
    species: 'Chat',
    breed: 'Européen',
    sex: 'Mâle',
    birthDate: '2019-09-03',
    weight: 4.8,
    color: 'Roux',
    identificationNumber: '250268888888888',
    treatments: 'Aucun traitement en cours',
    allergies: 'Aucune connue',
    diet: 'Pâtée mixte matin / croquettes soir',
    specialInstructions: 'Fugueur — ne jamais laisser la porte ouverte.',
    vetName: 'Dr. Moreau — Clinique Vet72',
    vetPhone: '02 43 00 00 00',
    vetAddress: 'Le Mans',
    qrToken: 'demo-milo-presentoir',
    createdAt: '2024-01-10T10:05:00.000Z',
  },
  {
    id: 'demo-pet-nori',
    ownerId: DEMO_OWNER.id,
    photo: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=400&h=400&fit=crop&q=80',
    name: 'Nori',
    species: 'Chien',
    breed: 'Cocker',
    sex: 'Femelle',
    birthDate: '2022-11-20',
    weight: 11.2,
    color: 'Doré',
    identificationNumber: '250267777777777',
    treatments: 'Traitement otite terminé le 01/10',
    allergies: 'Aucune connue',
    diet: 'Ration ménagère validée par le véto',
    specialInstructions: 'Adore les enfants. Fragile des oreilles.',
    vetName: 'Dr. Bernard',
    vetPhone: '02 43 11 22 33',
    vetAddress: 'Allonnes',
    qrToken: 'demo-nori-presentoir',
    createdAt: '2024-06-01T09:00:00.000Z',
  },
]

export const DEMO_REFERENTS: Referent[] = [
  {
    id: 'demo-ref-1',
    ownerId: DEMO_OWNER.id,
    firstName: 'Sophie',
    lastName: 'Martin',
    phone: '06 98 76 54 32',
    email: 'sophie.demo@securpats.fr',
    address: 'Le Mans — sœur',
    priority: 1,
  },
  {
    id: 'demo-ref-2',
    ownerId: DEMO_OWNER.id,
    firstName: 'Thomas',
    lastName: 'Leroy',
    phone: '07 11 22 33 44',
    email: 'thomas.demo@securpats.fr',
    address: 'Coulaines — voisin de confiance',
    priority: 2,
  },
  {
    id: 'demo-ref-3',
    ownerId: DEMO_OWNER.id,
    firstName: 'Émilie',
    lastName: 'Rousseau',
    phone: '06 55 44 33 22',
    email: 'emilie.demo@securpats.fr',
    address: 'Pet-sitter habituelle',
    priority: 3,
  },
]

export type DemoDocument = PetDocument & {
  previewTitle: string
  previewBody: string
}

export const DEMO_DOCUMENTS: DemoDocument[] = [
  {
    id: 'demo-doc-1',
    ownerId: DEMO_OWNER.id,
    petId: 'demo-pet-luna',
    name: 'Carnet de santé — Luna',
    category: 'carnet_sante',
    fileName: 'carnet-luna-demo.pdf',
    fileSize: 245_000,
    uploadedAt: '2025-03-12T14:00:00.000Z',
    previewTitle: 'Carnet de santé (démo)',
    previewBody:
      'Vaccinations à jour : rage, leptospirose, kennel cough.\nDernier rappel : 12/03/2025 — Clinique Vet72.\nPoids : 16,5 kg. Identification ICAD OK.\n\nCeci est un document fictif pour démonstration présentoir.',
  },
  {
    id: 'demo-doc-2',
    ownerId: DEMO_OWNER.id,
    petId: 'demo-pet-milo',
    name: 'Ordonnance stérilisation — Milo',
    category: 'ordonnance',
    fileName: 'ordonnance-milo-demo.pdf',
    fileSize: 128_000,
    uploadedAt: '2024-11-02T09:30:00.000Z',
    previewTitle: 'Ordonnance (démo)',
    previewBody:
      'Dr. Moreau — Anti-inflammatoire 3 jours, repos.\nContrôle cicatrice prévu.\n\nDocument fictif SécurPats — présentoir.',
  },
  {
    id: 'demo-doc-3',
    ownerId: DEMO_OWNER.id,
    petId: 'demo-pet-luna',
    name: 'Assurance santé animale — Luna',
    category: 'assurance',
    fileName: 'assurance-luna-demo.pdf',
    fileSize: 310_000,
    uploadedAt: '2025-01-05T11:00:00.000Z',
    previewTitle: 'Contrat d’assurance (démo)',
    previewBody:
      'Formule Confort — n° DEMO-88421\nAnimal : Luna (Border Collie)\nFranchise : 50 € / sinistre\n\nFictif — pour montrer l’espace documents abonné.',
  },
  {
    id: 'demo-doc-4',
    ownerId: DEMO_OWNER.id,
    name: 'Directives anticipées — foyer Martin',
    category: 'directives_anticipees',
    fileName: 'directives-martin-demo.pdf',
    fileSize: 96_000,
    uploadedAt: '2025-06-18T16:20:00.000Z',
    previewTitle: 'Directives anticipées (démo)',
    previewBody:
      'En cas d’empêchement du propriétaire :\n1) Contacter Sophie Martin (priorité 1)\n2) Luna et Nori restent ensemble si possible\n3) Milo : garder le régime actuel\n\nDocument fictif de démonstration.',
  },
  {
    id: 'demo-doc-5',
    ownerId: DEMO_OWNER.id,
    petId: 'demo-pet-nori',
    name: 'Facture vétérinaire otite — Nori',
    category: 'facture',
    fileName: 'facture-nori-demo.pdf',
    fileSize: 84_000,
    uploadedAt: '2025-10-02T10:15:00.000Z',
    previewTitle: 'Facture véto (démo)',
    previewBody:
      'Consultation + traitement otite — 78,50 €\nPayé le 02/10/2025\n\nExemple de pièce jointe disponible avec l’abonnement.',
  },
]

export const DEMO_LOCKED_WITHOUT_SUB: Array<{
  title: string
  detail: string
  category: DocumentCategory | 'qr' | 'alertes' | 'carte'
}> = [
  {
    title: 'QR Code d’urgence scannable',
    detail: 'Un passant, un soignant ou un référent ouvre la fiche en 2 secondes.',
    category: 'qr',
  },
  {
    title: 'Documents toujours accessibles',
    detail: 'Carnets, ordonnances, assurances — même si vous n’êtes pas joignable.',
    category: 'carnet_sante',
  },
  {
    title: 'Alertes aux référents',
    detail: 'En urgence, vos contacts prioritaires sont prévenus automatiquement.',
    category: 'alertes',
  },
  {
    title: 'Carte d’urgence imprimable',
    detail: 'Une carte par animal à glisser dans le portefeuille ou sur le collier.',
    category: 'carte',
  },
]
