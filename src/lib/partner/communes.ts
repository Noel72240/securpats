/** Autocomplétion communes via geo.api.gouv.fr */

export type PartnerCommune = {
  label: string
  name: string
  postalCode: string
  insee: string
  cityCode?: string
}

type GeoCommune = {
  nom?: string
  code?: string
  codesPostaux?: string[]
  _score?: number
}

export async function searchCommunes(query: string, limit = 8): Promise<PartnerCommune[]> {
  const q = query.trim()
  if (q.length < 2) return []

  const isPostal = /^\d{2,5}$/.test(q)
  const url = isPostal
    ? `https://geo.api.gouv.fr/communes?codePostal=${encodeURIComponent(q)}&fields=nom,code,codesPostaux&limit=${limit}`
    : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&fields=nom,code,codesPostaux&boost=population&limit=${limit}`

  const res = await fetch(url)
  if (!res.ok) return []
  const data = (await res.json()) as GeoCommune[]
  const out: PartnerCommune[] = []

  for (const row of data) {
    const name = row.nom?.trim()
    const insee = row.code?.trim()
    if (!name || !insee) continue
    const postals = row.codesPostaux?.length ? row.codesPostaux : ['']
    for (const postalCode of postals) {
      out.push({
        name,
        postalCode,
        insee,
        cityCode: insee,
        label: postalCode ? `${name} (${postalCode})` : name,
      })
      if (out.length >= limit) return out
    }
  }
  return out
}

export function communeKey(c: PartnerCommune): string {
  return `${c.insee}:${c.postalCode}`
}
