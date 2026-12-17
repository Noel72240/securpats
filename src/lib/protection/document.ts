import { jsPDF } from 'jspdf'
import { DEATH_SOLUTIONS, LEGAL_DISCLAIMER, planStatusLabel, PROTECTION_SITUATIONS } from './types'
import type { DeathDispositionRow, OrientationRow, ProtectionPlanRow } from './api'

export type ProtectionPdfInput = {
  ownerLabel: string
  ownerEmail: string
  ownerPhone: string
  qrHint: string
  pets: Array<{ id: string; name: string; species: string }>
  referents: Array<{ name: string; phone: string; relation: string }>
  veterinarian: string
  plan: ProtectionPlanRow | null
  dispositions: DeathDispositionRow[]
  orientations: OrientationRow[]
}

export const PROTECTION_PDF_TITLE = 'Mon plan de protection animalier SecurPats'

export function protectionPdfFileName(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `plan-protection-securpats-${y}-${m}-${d}.pdf`
}

export async function buildProtectionPlanPdf(input: ProtectionPdfInput): Promise<{ blob: Blob; fileName: string }> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14
  let y = 16

  const ensure = (need: number) => {
    if (y + need > 280) {
      doc.addPage()
      y = 16
    }
  }

  const title = (t: string) => {
    ensure(12)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(15, 39, 68)
    doc.text(t, margin, y)
    y += 8
  }

  const para = (t: string, size = 10) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(size)
    doc.setTextColor(30, 41, 59)
    const lines = doc.splitTextToSize(t, pageW - margin * 2)
    ensure(lines.length * 5 + 2)
    doc.text(lines, margin, y)
    y += lines.length * 5 + 2
  }

  const line = (label: string, value: string) => {
    para(`${label} : ${value || '—'}`, 9.5)
  }

  // Header
  doc.setFillColor(13, 148, 136)
  doc.rect(0, 0, pageW, 22, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(PROTECTION_PDF_TITLE, margin, 14)
  y = 30

  para(`Généré le ${new Date().toLocaleString('fr-FR')}`, 9)
  line('Propriétaire', input.ownerLabel)
  line('E-mail', input.ownerEmail)
  line('Téléphone', input.ownerPhone)
  line('QR SecurPats', input.qrHint)
  line('Statut du plan', planStatusLabel(input.plan?.status || 'to_complete'))
  line(
    'Dernière actualisation',
    input.plan?.last_reviewed_at
      ? new Date(input.plan.last_reviewed_at).toLocaleString('fr-FR')
      : '—',
  )

  title('Animaux')
  if (!input.pets.length) para('Aucun animal enregistré.')
  for (const p of input.pets) {
    line('Animal', `${p.name} (${p.species})`)
  }

  title('Référents d’urgence')
  if (!input.referents.length) para('Aucun référent enregistré.')
  for (const r of input.referents) {
    line('Référent', `${r.name} — ${r.phone} (${r.relation || '—'})`)
  }

  title('Vétérinaire référent')
  para(input.veterinarian || 'Non renseigné')

  title('Situations anticipées')
  const sits = (input.plan?.situations || [])
    .map((id) => PROTECTION_SITUATIONS.find((s) => s.id === id)?.label || id)
    .join(', ')
  para(sits || 'Non renseignées')

  title('Solutions de prise en charge temporaire')
  para(input.plan?.temporary_solutions || '—')

  title('Solutions de prise en charge définitive')
  para(input.plan?.definitive_solutions || '—')

  title('Dispositions en cas de décès')
  if (!input.dispositions.length) para('Aucune disposition renseignée.')
  for (const d of input.dispositions) {
    const pet = input.pets.find((p) => p.id === d.pet_id)
    ensure(20)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(pet?.name || d.pet_id, margin, y)
    y += 5
    const sols = (d.solutions || [])
      .map((id) => DEATH_SOLUTIONS.find((s) => s.id === id)?.label || id)
      .join(' ; ')
    para(`Solutions : ${sols || '—'}`)
    line('Personne / organisme', d.chosen_name)
    line('Coordonnées', d.chosen_contact)
    line('Accord de prise en charge', d.care_agreement)
    line('Dispositions testamentaires', d.has_testamentary_provisions ? 'Oui' : 'Non')
    if (d.notary_contact) line('Notaire', d.notary_contact)
    if (d.extra_info) para(`Infos : ${d.extra_info}`)
  }

  title('Organismes / orientations SecurPats')
  if (!input.orientations.length) {
    para(input.plan?.oriented_organizations || 'Aucune orientation pour le moment.')
  }
  for (const o of input.orientations) {
    line('Organisme', o.org_name)
    para(o.solution_summary || '')
    line('Coordonnées', o.contact_info)
    line('Statut', o.status)
    if (o.admin_comment) para(`Commentaire SecurPats : ${o.admin_comment}`)
  }

  title('Recommandations SecurPats')
  para(input.plan?.securpats_recommendations || '—')

  title('Mention légale')
  para(LEGAL_DISCLAIMER, 8.5)

  title('Signature du propriétaire')
  para('Nom : ____________________________    Date : ____ / ____ / ________', 10)
  para('Signature :', 10)
  y += 18
  doc.setDrawColor(148, 163, 184)
  doc.line(margin, y, pageW - margin, y)

  return { blob: doc.output('blob'), fileName: protectionPdfFileName() }
}

export async function downloadProtectionPlanPdf(input: ProtectionPdfInput) {
  const { blob, fileName } = await buildProtectionPlanPdf(input)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}
