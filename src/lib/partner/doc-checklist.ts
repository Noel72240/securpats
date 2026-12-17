/** Checklist justificatifs professionnels partenaires animaliers. */

export type PartnerDocsRow = {
  siret: string | null
  insurance_doc_path?: string | null
  acaced_doc_path?: string | null
  docs_verified_at?: string | null
}

export function partnerDocsStatus(row: PartnerDocsRow) {
  const siretOk = Boolean(row.siret && row.siret.replace(/\s/g, '').length >= 9)
  const insuranceOk = Boolean(row.insurance_doc_path)
  const acacedOk = Boolean(row.acaced_doc_path)
  const allOk = siretOk && insuranceOk && acacedOk
  return {
    siretOk,
    insuranceOk,
    acacedOk,
    allOk,
    verifiedAt: row.docs_verified_at || null,
  }
}
