-- Rate-limit durable (partagé entre instances Vercel) pour anti-abus SMS / pro-login
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS rate_limit_buckets_reset_idx
  ON public.rate_limit_buckets (reset_at);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

-- Pas d'accès client : uniquement service_role
DROP POLICY IF EXISTS "rate_limit_deny_all" ON public.rate_limit_buckets;
CREATE POLICY "rate_limit_deny_all"
  ON public.rate_limit_buckets
  FOR ALL
  TO authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

COMMENT ON TABLE public.rate_limit_buckets IS
  'Compteurs anti-abus partagés (service_role). Fallback mémoire si table absente.';
