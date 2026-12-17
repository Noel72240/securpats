-- Correction rôles partenaires mal étiquetés + audit admin + préférences de communication

-- 1) Comptes liés à une fiche partenaire mais restés « owner »
UPDATE public.profiles p
SET role = 'partner'
FROM public.animal_partners ap
WHERE ap.user_id = p.id
  AND p.role = 'owner';

-- 2) Journal d’actions administratives
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'user',
  target_id TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_audit_logs_admin" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_admin" ON public.admin_audit_logs
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3) Préférences de communication propriétaire (facultatif)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS communication_channels TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS communication_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_sign_in_at TIMESTAMPTZ;

COMMENT ON COLUMN public.profiles.communication_channels IS
  'Canaux privilégiés : phone, sms, email, app_notification.';
COMMENT ON COLUMN public.profiles.communication_notes IS
  'Consignes de communication (ex. préférer SMS). Pas de données médicales.';

-- 4) Aligner last_sign_in_at depuis Auth (si accessible)
UPDATE public.profiles p
SET last_sign_in_at = u.last_sign_in_at
FROM auth.users u
WHERE u.id = p.id
  AND u.last_sign_in_at IS NOT NULL
  AND (p.last_sign_in_at IS DISTINCT FROM u.last_sign_in_at);
