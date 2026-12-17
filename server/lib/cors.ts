import type { VercelRequest, VercelResponse } from '@vercel/node'

function isAllowedOrigin(origin: string): boolean {
  if (
    origin === 'https://localhost'
    || origin === 'capacitor://localhost'
    || origin === 'http://localhost'
    || origin === 'http://127.0.0.1'
    || origin === 'https://www.securpats.fr'
    || origin === 'https://securpats.fr'
  ) {
    return true
  }
  // Preview Vercel du projet (optionnel)
  if (origin.endsWith('.securpats.fr')) return true
  if (/^https:\/\/securpats(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true
  // Dev Vite
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return true
  return false
}

/** CORS strict : pas de wildcard `*` (évite l’usage API depuis n’importe quel site). */
export function applyCors(req: VercelRequest, res: VercelResponse): boolean {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : ''

  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  } else if (!origin) {
    // Requêtes same-origin / outils sans Origin (curl, webhooks) — pas de header CORS
  } else {
    // Origine refusée : pas d’Allow-Origin → le navigateur bloque
    if (req.method === 'OPTIONS') {
      res.status(403).end()
      return true
    }
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS,PUT,DELETE')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Max-Age', '86400')

  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return true
  }
  return false
}
