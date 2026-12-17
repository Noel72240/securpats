-- Priorité 2 : signalements publics vérifiés par SMS (pas d'alerte auto aux référents)

CREATE TABLE IF NOT EXISTS public_signalements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  token_type TEXT NOT NULL CHECK (token_type IN ('pet', 'owner')),
  qr_token TEXT NOT NULL,
  motif TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  reporter_phone_e164 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_sms'
    CHECK (status IN ('pending_sms', 'a_verifier', 'rejected', 'handled')),
  ip_hash TEXT,
  device_hash TEXT,
  sms_verified_at TIMESTAMPTZ,
  owner_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  pet_id UUID REFERENCES pets(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS public_signalements_status_idx
  ON public_signalements (status, created_at DESC);
CREATE INDEX IF NOT EXISTS public_signalements_qr_idx
  ON public_signalements (qr_token, created_at DESC);
CREATE INDEX IF NOT EXISTS public_signalements_phone_idx
  ON public_signalements (reporter_phone_e164, created_at DESC);

CREATE TABLE IF NOT EXISTS public_signalement_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  signalement_id UUID NOT NULL REFERENCES public_signalements(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  consumed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS public_signalement_otps_sig_idx
  ON public_signalement_otps (signalement_id, created_at DESC);

ALTER TABLE public_signalements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_signalement_otps ENABLE ROW LEVEL SECURITY;

-- Pas d'accès client direct : uniquement service role / API
DROP POLICY IF EXISTS "public_signalements_admin_read" ON public_signalements;
CREATE POLICY "public_signalements_admin_read"
  ON public_signalements FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

COMMENT ON TABLE public_signalements IS
  'Signalements publics QR — classés à vérifier après SMS, sans alerte auto référents.';
