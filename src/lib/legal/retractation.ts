/**
 * Calculs et libellés — droit de rétractation (L.221-18 et s. C. conso).
 * Les jours fériés listés sont indicatifs FR métropole ; validation juridique requise.
 */

export const CGV_RETRACTATION_VERSION = '2026-12-17'

/** Jours fériés FR métropole 2026–2027 (à valider juridiquement / calendrier officiel). */
const FR_PUBLIC_HOLIDAYS = new Set([
  '2026-01-01', '2026-04-06', '2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25',
  '2026-07-14', '2026-08-15', '2026-11-01', '2026-11-11', '2026-12-25',
  '2027-01-01', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-08', '2027-05-17',
  '2027-07-14', '2027-08-15', '2027-11-01', '2027-11-11', '2027-12-25',
])

function toYmd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isNonBusinessDay(date: Date): boolean {
  const day = date.getDay()
  if (day === 0 || day === 6) return true
  return FR_PUBLIC_HOLIDAYS.has(toYmd(date))
}

/** Ajoute N jours calendaires puis prolonge jusqu'au 1er jour ouvrable si expiration WE/férié. */
export function computeRetractationDeadline(startDate: Date | string, calendarDays = 14): Date {
  const start = typeof startDate === 'string' ? parseYmd(startDate.slice(0, 10)) : new Date(startDate)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  end.setDate(end.getDate() + calendarDays)
  while (isNonBusinessDay(end)) {
    end.setDate(end.getDate() + 1)
  }
  return end
}

export function formatRetractationDeadline(startDate: Date | string, calendarDays = 14): string {
  const d = computeRetractationDeadline(startDate, calendarDays)
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function isWithinRetractationPeriod(startDate: Date | string, now = new Date()): boolean {
  const deadline = computeRetractationDeadline(startDate)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return today.getTime() <= deadline.getTime()
}

export function scheduledActivationAt(contractStart: Date | string, earlyActivation: boolean): Date {
  if (earlyActivation) {
    return typeof contractStart === 'string' ? parseYmd(contractStart.slice(0, 10)) : new Date(contractStart)
  }
  return computeRetractationDeadline(contractStart)
}

export const EARLY_ACTIVATION_LABEL =
  'Je demande expressément l’activation de mon abonnement SecurPats avant l’expiration du délai légal de rétractation de 14 jours. Je reconnais qu’en cas de rétractation après le début de l’exécution du service, un montant proportionnel au service effectivement fourni pourra rester à ma charge, conformément au Code de la consommation.'

export const PERSONALIZED_PRODUCT_NOTICE =
  'Ce produit est confectionné selon vos spécifications ou personnalisé à votre demande. Il ne bénéficie donc pas du droit légal de rétractation, conformément à l’article L.221-28 du Code de la consommation. Vos droits relatifs aux garanties légales restent applicables.'

export const WITHDRAWAL_STATUS_LABELS: Record<string, string> = {
  received: 'Demande reçue',
  processing: 'En cours de traitement',
  awaiting_return: 'En attente du retour du produit',
  refunded_full: 'Remboursement total effectué',
  refunded_partial: 'Remboursement partiel effectué',
  out_of_time: 'Demande hors délai, à examiner',
  legal_exception: 'Produit relevant d’une exception légale, à examiner',
  cancelled_duplicate: 'Doublon annulé',
}

export function buildWithdrawalReference(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `RET-${y}${m}${d}-${rand}`
}

/** Remboursement proportionnel abonnement (jours non consommés / période). */
export function proportionalRefundCents(params: {
  amountPaidCents: number
  periodStart: Date | string
  periodEnd: Date | string
  retractAt?: Date
}): number {
  const start = typeof params.periodStart === 'string' ? parseYmd(params.periodStart.slice(0, 10)) : params.periodStart
  const end = typeof params.periodEnd === 'string' ? parseYmd(params.periodEnd.slice(0, 10)) : params.periodEnd
  const at = params.retractAt ?? new Date()
  const totalMs = end.getTime() - start.getTime()
  if (totalMs <= 0) return params.amountPaidCents
  const remainingMs = Math.max(0, end.getTime() - at.getTime())
  const ratio = Math.min(1, remainingMs / totalMs)
  return Math.round(params.amountPaidCents * ratio)
}
