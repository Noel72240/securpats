import { getSupabase } from '@/lib/supabase/client'

export type MfaStatus = {
  enabled: boolean
  factorId: string | null
  aal: 'aal1' | 'aal2' | string
}

export async function getMfaStatus(): Promise<MfaStatus> {
  const supabase = getSupabase()
  const [{ data: aal }, { data: factors }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ])
  const totp = factors?.totp?.find(f => f.status === 'verified') ?? null
  return {
    enabled: Boolean(totp),
    factorId: totp?.id ?? null,
    aal: (aal?.currentLevel as MfaStatus['aal']) || 'aal1',
  }
}

export async function enrollTotp() {
  const supabase = getSupabase()
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'SécurPats Pro',
  })
  if (error || !data) return { error: error?.message || 'Inscription 2FA impossible', data: null }
  return {
    error: null,
    data: {
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    },
  }
}

export async function verifyTotpEnrollment(factorId: string, code: string) {
  const supabase = getSupabase()
  const challenge = await supabase.auth.mfa.challenge({ factorId })
  if (challenge.error || !challenge.data) {
    return { error: challenge.error?.message || 'Challenge 2FA impossible' }
  }
  const verified = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.data.id,
    code: code.replace(/\D/g, ''),
  })
  if (verified.error) return { error: verified.error.message }
  return { error: null }
}

export async function challengeAndVerifyTotp(factorId: string, code: string) {
  return verifyTotpEnrollment(factorId, code)
}

export async function unenrollTotp(factorId: string) {
  const supabase = getSupabase()
  const { error } = await supabase.auth.mfa.unenroll({ factorId })
  return { error: error?.message ?? null }
}
