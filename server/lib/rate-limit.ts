/**
 * Rate-limit anti-abus.
 * 1) Essaie un bucket durable en base (partagé entre instances Vercel)
 * 2) Fallback mémoire locale si table absente / erreur
 */

import { getSupabaseAdmin } from './supabase-admin.js'

type Bucket = { count: number; resetAt: number }

const memoryBuckets = new Map<string, Bucket>()

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number }

function memoryCheck(key: string, opts: { limit: number; windowMs: number }): RateLimitResult {
  const now = Date.now()
  const existing = memoryBuckets.get(key)

  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + opts.windowMs })
    return { ok: true }
  }

  if (existing.count >= opts.limit) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }

  existing.count += 1
  memoryBuckets.set(key, existing)
  return { ok: true }
}

async function dbCheck(key: string, opts: { limit: number; windowMs: number }): Promise<RateLimitResult | null> {
  const admin = getSupabaseAdmin()
  if (!admin) return null

  const now = Date.now()
  const nowIso = new Date(now).toISOString()

  try {
    const { data: row, error } = await admin
      .from('rate_limit_buckets')
      .select('bucket_key, count, reset_at')
      .eq('bucket_key', key)
      .maybeSingle()

    if (error) {
      // Table absente / RLS / etc. → fallback mémoire
      if (/rate_limit_buckets|schema cache|does not exist/i.test(error.message || '')) return null
      console.warn('[rate-limit] db read', error.message)
      return null
    }

    const resetAtMs = row?.reset_at ? new Date(row.reset_at).getTime() : 0
    const expired = !row || resetAtMs <= now

    if (expired) {
      const resetAt = new Date(now + opts.windowMs).toISOString()
      const { error: upErr } = await admin.from('rate_limit_buckets').upsert({
        bucket_key: key,
        count: 1,
        reset_at: resetAt,
        updated_at: nowIso,
      })
      if (upErr) return null
      return { ok: true }
    }

    if ((row.count ?? 0) >= opts.limit) {
      return {
        ok: false,
        retryAfterSec: Math.max(1, Math.ceil((resetAtMs - now) / 1000)),
      }
    }

    const { error: incErr } = await admin
      .from('rate_limit_buckets')
      .update({ count: (row.count ?? 0) + 1, updated_at: nowIso })
      .eq('bucket_key', key)
    if (incErr) return null
    return { ok: true }
  } catch (e) {
    console.warn('[rate-limit] db exception', e)
    return null
  }
}

/** Sync API (mémoire) — rétrocompat. */
export function checkRateLimit(
  key: string,
  opts: { limit: number; windowMs: number },
): RateLimitResult {
  return memoryCheck(key, opts)
}

/** Async : base d’abord, sinon mémoire. */
export async function checkRateLimitAsync(
  key: string,
  opts: { limit: number; windowMs: number },
): Promise<RateLimitResult> {
  const db = await dbCheck(key, opts)
  if (db) return db
  return memoryCheck(key, opts)
}

export function pruneRateLimits(): void {
  const now = Date.now()
  for (const [k, v] of memoryBuckets) {
    if (v.resetAt <= now) memoryBuckets.delete(k)
  }
}
