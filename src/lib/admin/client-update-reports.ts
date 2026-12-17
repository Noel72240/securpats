/** Comptes rendus PDF des mises à jour suite aux demandes cliente. */

export type ClientUpdateReport = {
  id: string
  title: string
  summary: string
  dateLabel: string
  lot: string
  fileName: string
  /** Chemin public (servi tel quel par Vercel). */
  href: string
}

export const CLIENT_UPDATE_REPORTS: ClientUpdateReport[] = [
  {
    id: 'johanna-2026-12-15-volontes-anticipees',
    title: 'Volontés anticipées — état des lieux & plan',
    summary:
      'Analyse du brief cliente, Lot A livré (renommage, situations, sans référent, brouillon, multi-scope), lots B→F planifiés.',
    dateLabel: '15 décembre 2026',
    lot: 'Lot A / plan',
    fileName: '2026-12-15-volontes-anticipees-plan.html',
    href: '/admin/mises-a-jour/2026-12-15-volontes-anticipees-plan.html',
  },
  {
    id: 'johanna-2026-12-13-missions-coordination',
    title: 'Créer une mission + suivi des statuts',
    summary:
      'Bouton Créer une mission (admin), demande SDIS/gendarmerie, statuts, historique, notification email.',
    dateLabel: '13 décembre 2026',
    lot: 'Lot 7',
    fileName: '2026-12-13-missions-coordination.html',
    href: '/admin/mises-a-jour/2026-12-13-missions-coordination.html',
  },
  {
    id: 'johanna-2026-12-12-qr-docs-partenaires',
    title: 'QR SDIS + vérif justificatifs partenaires',
    summary:
      'QR permanent formulaire candidatures dans l’espace SDIS ; checklist admin SIRET / RC pro / ACACED ; fiche candidature Happy Truffes 40 (Laurence, Mimizan).',
    dateLabel: '12 décembre 2026',
    lot: 'Lot 6',
    fileName: '2026-12-12-qr-sdis-et-verif-justificatifs.html',
    href: '/admin/mises-a-jour/2026-12-12-qr-sdis-et-verif-justificatifs.html',
  },
  {
    id: 'johanna-2026-12-10-partenaire-calendrier',
    title: 'Espace partenaire + calendrier pet-sitter',
    summary:
      'URL partenaire https://www.securpats.fr/partenaire — calendrier dispos pet-sitter visible proprio / pro / partenaire.',
    dateLabel: '10 décembre 2026',
    lot: 'Lot 5',
    fileName: '2026-12-10-espace-partenaire-et-calendrier-petsitter.pdf',
    href: '/admin/mises-a-jour/2026-12-10-espace-partenaire-et-calendrier-petsitter.pdf',
  },
  {
    id: 'remise-acces-2026-12-10',
    title: 'Remise des accès (URLs à jour)',
    summary:
      'Connexions proprio, pet-sitter, SDIS, gendarmerie + adresse espace partenaire et calendrier pet-sitter.',
    dateLabel: '10 décembre 2026',
    lot: 'Accès',
    fileName: 'remise-acces-cliente.html',
    href: '/admin/mises-a-jour/remise-acces-cliente.html',
  },
  {
    id: 'johanna-2026-12-10-missions',
    title: 'Lot 4 — Autorisations secours & missions',
    summary:
      'Matrice droits SecurPats vs pros, autorisations d’urgence proprio (3 cases), proposer mission (toggle org), cadre non-paiement.',
    dateLabel: '10 décembre 2026',
    lot: 'Lot 4',
    fileName: '2026-12-10-autorisations-secours-missions.pdf',
    href: '/admin/mises-a-jour/2026-12-10-autorisations-secours-missions.pdf',
  },
  {
    id: 'johanna-2026-12-10-juridique',
    title: 'Documents juridiques indispensables',
    summary:
      'CGV, CGU secours, conventions SDIS/gendarmerie/partenaire, mandat urgence, contrat prestation, RGPD.',
    dateLabel: '10 décembre 2026',
    lot: 'Juridique',
    fileName: '2026-12-10-documents-juridiques.pdf',
    href: '/admin/mises-a-jour/2026-12-10-documents-juridiques.pdf',
  },
  {
    id: 'johanna-2026-12-09',
    title: 'Lot 3 — Retours Johanna (CDC partenaire)',
    summary:
      'Pas une assurance, visuel kit, calendrier, communes + rayon, statut immédiat, docs pro, navigation partenaire.',
    dateLabel: '9 décembre 2026',
    lot: 'Lot 3',
    fileName: '2026-12-09-retours-johanna-partenaire.pdf',
    href: '/admin/mises-a-jour/2026-12-09-retours-johanna-partenaire.pdf',
  },
  {
    id: 'cdc-partenaire-2026-12-09',
    title: 'Cahier des charges — Espace partenaire V1',
    summary: 'Document source Johanna du 9 décembre 2026 (maquettes et priorités).',
    dateLabel: '9 décembre 2026',
    lot: 'CDC',
    fileName: 'SecurPats_Cahier_des_charges_espace_partenaire.pdf',
    href: '/admin/mises-a-jour/SecurPats_Cahier_des_charges_espace_partenaire.pdf',
  },
  {
    id: 'synthese-2026-12',
    title: 'Synthèse — Mises à jour cliente',
    summary: 'Vue d’ensemble des lots 1 et 2 livrés en décembre 2026.',
    dateLabel: 'Décembre 2026',
    lot: 'Synthèse',
    fileName: '2026-12-synthese-mises-a-jour.pdf',
    href: '/admin/mises-a-jour/2026-12-synthese-mises-a-jour.pdf',
  },
  {
    id: 'lot1-047',
    title: 'Lot 1 — Retours cliente (047 / 048)',
    summary:
      'Pet-Sitter gratuit, kit / tarifs, espèces, directives & référents par animal, partenaires.',
    dateLabel: 'Décembre 2026',
    lot: 'Lot 1',
    fileName: '2026-12-retours-cliente-047.pdf',
    href: '/admin/mises-a-jour/2026-12-retours-cliente-047.pdf',
  },
  {
    id: 'lot2-049',
    title: 'Lot 2 — Fiche visuelle & QR multi-animaux (049)',
    summary:
      'Photos face/profil, IDs SP-xx, QR foyer multi-animaux, situations d’urgence, réponses référent, CTA accessoires.',
    dateLabel: '8 décembre 2026',
    lot: 'Lot 2',
    fileName: '2026-12-fiche-visuelle-qr-049.pdf',
    href: '/admin/mises-a-jour/2026-12-fiche-visuelle-qr-049.pdf',
  },
]

const SEEN_STORAGE_KEY = 'securpats.admin.client-updates.seen'
export const CLIENT_UPDATES_CHANGED_EVENT = 'client-updates-seen-changed'

function readSeenIds(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function getUnseenClientUpdateIds(): string[] {
  const seen = new Set(readSeenIds())
  return CLIENT_UPDATE_REPORTS.filter((r) => !seen.has(r.id)).map((r) => r.id)
}

export function getUnseenClientUpdateCount(): number {
  return getUnseenClientUpdateIds().length
}

export function markAllClientUpdatesSeen(): void {
  try {
    localStorage.setItem(
      SEEN_STORAGE_KEY,
      JSON.stringify(CLIENT_UPDATE_REPORTS.map((r) => r.id)),
    )
  } catch {
    /* ignore quota / private mode */
  }
  window.dispatchEvent(new Event(CLIENT_UPDATES_CHANGED_EVENT))
}
