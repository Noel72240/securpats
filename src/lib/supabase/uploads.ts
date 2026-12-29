import { uploadFile, documentPath, STORAGE_BUCKETS } from './storage'

function safeFileName(name: string) {
  return `${Date.now()}-${name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
}

export async function uploadDocumentFile(userId: string, petId: string | undefined, file: File) {
  const path = documentPath(userId, petId, safeFileName(file.name))
  return uploadFile(STORAGE_BUCKETS.documents, path, file)
}

export async function uploadPetPhotoFile(userId: string, petId: string, file: File) {
  const path = `${userId}/${petId}/${safeFileName(file.name)}`
  return uploadFile(STORAGE_BUCKETS.pets, path, file, { upsert: true })
}

export async function uploadSiteAssetFile(folder: string, file: File) {
  const path = `${folder}/${safeFileName(file.name)}`
  return uploadFile(STORAGE_BUCKETS.site, path, file, { upsert: true })
}

export async function uploadShopProductImage(file: File) {
  return uploadSiteAssetFile('shop', file)
}

/** PDF ebook privé (bucket shop-digital, admin uniquement). */
export async function uploadShopDigitalPdf(productId: string, file: File) {
  const path = `${productId}/${safeFileName(file.name)}`
  const { path: stored, error } = await uploadFile(STORAGE_BUCKETS.shopDigital, path, file, {
    upsert: true,
  })
  return { path: stored, error }
}

export async function uploadActuCoverImage(file: File) {
  return uploadSiteAssetFile('actu', file)
}

export async function uploadAvatarFile(userId: string, file: File) {
  const path = `${userId}/${safeFileName(file.name)}`
  return uploadFile(STORAGE_BUCKETS.avatars, path, file, { upsert: true })
}

export async function uploadPetSitterDocFile(
  userId: string,
  kind: 'id' | 'address' | 'criminal' | 'tav' | 'lightGoods' | 'dreal' | 'ddpp' | 'insuranceTransport',
  file: File,
) {
  const path = `${userId}/${kind}/${safeFileName(file.name)}`
  return uploadFile(STORAGE_BUCKETS.petsitter, path, file, { upsert: true })
}

export type CaregiverDocKind =
  | 'id'
  | 'address'
  | 'criminal'
  | 'insurance'
  | 'housing'
  | 'outdoor'
  | 'own-animals'

export async function uploadCaregiverDocFile(userId: string, kind: CaregiverDocKind, file: File) {
  // folder[1] = userId pour respecter la policy petsitter-docs
  const path = `${userId}/caregiver/${kind}/${safeFileName(file.name)}`
  return uploadFile(STORAGE_BUCKETS.petsitter, path, file, { upsert: true })
}

/** Documents KYC propriétaire (même bucket privé). */
export async function uploadOwnerIdentityDocFile(userId: string, kind: 'id' | 'address', file: File) {
  const path = `${userId}/owner/${kind}/${safeFileName(file.name)}`
  return uploadFile(STORAGE_BUCKETS.petsitter, path, file, { upsert: true })
}

export type PartnerDocKind = 'insurance' | 'acaced' | 'siret' | 'tav' | 'lightGoods' | 'dreal' | 'ddpp' | 'insuranceTransport'

/** Justificatifs partenaire animalier (même bucket privé petsitter-docs). */
export async function uploadPartnerDocFile(userId: string, kind: PartnerDocKind, file: File) {
  const path = `${userId}/partner/${kind}/${safeFileName(file.name)}`
  return uploadFile(STORAGE_BUCKETS.petsitter, path, file, { upsert: true })
}

export async function getCaregiverDocSignedUrl(storagePath: string, expiresIn = 3600) {
  const { getSupabase } = await import('./client')
  const { data, error } = await getSupabase().storage
    .from(STORAGE_BUCKETS.petsitter)
    .createSignedUrl(storagePath, expiresIn)
  if (error || !data?.signedUrl) return { url: null as string | null, error: error?.message || 'URL impossible' }
  return { url: data.signedUrl, error: null as string | null }
}

export async function getDocumentSignedUrl(storagePath: string, expiresIn = 3600) {
  const { getSupabase } = await import('./client')
  const { data, error } = await getSupabase().storage
    .from(STORAGE_BUCKETS.documents)
    .createSignedUrl(storagePath, expiresIn)
  if (error) return { url: null as string | null, error: error.message }
  return { url: data.signedUrl, error: null }
}

export async function getPetsitterDocSignedUrl(storagePath: string, expiresIn = 3600) {
  const { getSupabase } = await import('./client')
  const { data, error } = await getSupabase().storage
    .from(STORAGE_BUCKETS.petsitter)
    .createSignedUrl(storagePath, expiresIn)
  if (error) return { url: null as string | null, error: error.message }
  return { url: data.signedUrl, error: null }
}
