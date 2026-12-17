import crypto from 'node:crypto'

type ServiceAccount = {
  project_id: string
  client_email: string
  private_key: string
}

export type FcmSendResult = {
  sent: number
  failed: number
  errors: string[]
}

let cachedToken: { value: string; exp: number } | null = null

function loadServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as ServiceAccount
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null
    return {
      ...parsed,
      private_key: parsed.private_key.replace(/\\n/g, '\n'),
    }
  } catch {
    return null
  }
}

export function isFcmConfigured(): boolean {
  return Boolean(loadServiceAccount())
}

function b64url(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input) : input
  return buf.toString('base64url')
}

async function getAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  if (cachedToken && cachedToken.exp > now + 60) return cachedToken.value

  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  )
  const unsigned = `${header}.${claim}`
  const sign = crypto.createSign('RSA-SHA256')
  sign.update(unsigned)
  sign.end()
  const signature = sign.sign(sa.private_key, 'base64url')
  const jwt = `${unsigned}.${signature}`

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: string }
  if (!res.ok || !json.access_token) {
    throw new Error(json.error || `OAuth token HTTP ${res.status}`)
  }
  cachedToken = {
    value: json.access_token,
    exp: now + (json.expires_in || 3600),
  }
  return json.access_token
}

export async function sendFcmToTokens(
  tokens: string[],
  payload: {
    title: string
    body: string
    data?: Record<string, string>
  },
): Promise<FcmSendResult> {
  const unique = [...new Set(tokens.map(t => t.trim()).filter(Boolean))]
  if (!unique.length) return { sent: 0, failed: 0, errors: [] }

  const sa = loadServiceAccount()
  if (!sa) {
    return {
      sent: 0,
      failed: unique.length,
      errors: ['FIREBASE_SERVICE_ACCOUNT_JSON non configurée sur Vercel'],
    }
  }

  const accessToken = await getAccessToken(sa)
  const errors: string[] = []
  let sent = 0
  let failed = 0

  for (const token of unique) {
    try {
      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: payload.title,
                body: payload.body,
              },
              data: payload.data || {},
              android: {
                priority: 'HIGH',
                notification: {
                  channel_id: 'default',
                  click_action: 'OPEN_APP',
                },
              },
            },
          }),
        },
      )
      if (!res.ok) {
        const errBody = await res.text()
        failed++
        errors.push(`HTTP ${res.status}: ${errBody.slice(0, 180)}`)
      } else {
        sent++
      }
    } catch (e) {
      failed++
      errors.push(e instanceof Error ? e.message : 'erreur FCM')
    }
  }

  return { sent, failed, errors }
}
