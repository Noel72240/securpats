import fs from 'fs'

const path = 'public/admin/mises-a-jour/2026-12-10-espace-partenaire-et-calendrier-petsitter.pdf'
const lines = [
  'SecurPats - Acces & calendriers',
  '10 decembre 2026',
  '',
  '1. Espace partenaire animalier',
  'https://www.securpats.fr/partenaire',
  'Tableau de bord : https://www.securpats.fr/partenaire/tableau-de-bord',
  'Missions, disponibilites, zones. Liaison compte via Admin.',
  '',
  '2. Calendrier pet-sitter',
  'Saisie : https://www.securpats.fr/pet-sitter/disponibilites',
  'Visible proprietaires : /app/pet-sitters',
  'Visible secours : /pro/pet-sitters',
  'Visible partenaires : /partenaire/pet-sitters',
  '',
  'SQL : A_APPLIQUER_SQL_052_petsitter_availability_calendar.sql',
]

function esc(s) {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

const content = [
  'BT',
  '/F1 12 Tf',
  '50 780 Td',
  '16 TL',
  ...lines.map((l, i) => `${i === 0 ? '' : 'T* '}(${esc(l)}) Tj`),
  'ET',
].join('\n')

const objects = [
  '1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n',
  '2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n',
  '3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n',
  `4 0 obj<< /Length ${Buffer.byteLength(content, 'utf8')} >>stream\n${content}\nendstream\nendobj\n`,
  '5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n',
]

let pdf = '%PDF-1.4\n'
const offsets = [0]
for (const o of objects) {
  offsets.push(Buffer.byteLength(pdf, 'utf8'))
  pdf += o
}
const xrefStart = Buffer.byteLength(pdf, 'utf8')
pdf += `xref\n0 ${objects.length + 1}\n`
pdf += '0000000000 65535 f \n'
for (let i = 1; i < offsets.length; i++) {
  pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
}
pdf += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
fs.writeFileSync(path, pdf)
console.log('wrote', path)
