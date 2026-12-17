-- Droit de rétractation (Code de la consommation L.221-18 et s.)
-- Préparé pour l'ouverture des paiements (janvier 2027).
-- Ne pas inventer de SIRET / adresse : identité légale = site_settings.

-- ─── Abonnements : consentement activation anticipée ─────────
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS early_activation_requested boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS early_activation_at timestamptz,
  ADD COLUMN IF NOT EXISTS cgv_version_accepted text,
  ADD COLUMN IF NOT EXISTS activation_scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS service_activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS retractation_deadline date,
  ADD COLUMN IF NOT EXISTS retractation_consent_ip text,
  ADD COLUMN IF NOT EXISTS retractation_consent_ua text;

COMMENT ON COLUMN public.subscriptions.early_activation_requested IS
  'Demande expresse d''exécution avant la fin du délai de rétractation (case non précochée)';
COMMENT ON COLUMN public.subscriptions.activation_scheduled_at IS
  'Date/heure d''activation prévue si pas d''exécution anticipée (fin du délai + prolongation WE/fériés)';
COMMENT ON COLUMN public.subscriptions.retractation_deadline IS
  'Dernier jour calendaire pour exercer le droit de rétractation (après prolongation éventuelle)';

-- ─── Boutique : exception L.221-28 (paramètre admin / validation juridique) ─
ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS retractation_excluded boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS product_kind text NOT NULL DEFAULT 'standard'
    CHECK (product_kind IN ('standard', 'personalized', 'mixed_kit'));

COMMENT ON COLUMN public.shop_products.retractation_excluded IS
  'Si true : produit relevant de L.221-28 (personnalisé) — fixé manuellement après validation juridique';
COMMENT ON COLUMN public.shop_products.product_kind IS
  'standard | personalized | mixed_kit — un kit mixte n''exclut pas automatiquement tous les articles';

-- ─── Demandes de rétractation ────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.withdrawal_status AS ENUM (
    'received',
    'processing',
    'awaiting_return',
    'refunded_full',
    'refunded_partial',
    'out_of_time',
    'legal_exception',
    'cancelled_duplicate'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.withdrawal_contract_type AS ENUM (
    'subscription_monthly',
    'subscription_yearly',
    'shop_order',
    'care_mission'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  consumer_email text NOT NULL,
  consumer_name text,
  consumer_address text,
  contract_type public.withdrawal_contract_type NOT NULL,
  contract_label text NOT NULL,
  order_number text,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  stripe_session_id text,
  stripe_payment_intent_id text,
  stripe_subscription_id text,
  stripe_charge_id text,
  stripe_refund_id text,
  contracted_at date,
  received_at date,
  deadline_at date NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  confirmation_email text NOT NULL,
  request_body text NOT NULL,
  early_activation_consent boolean NOT NULL DEFAULT false,
  amount_paid_cents integer NOT NULL DEFAULT 0,
  amount_refund_cents integer,
  status public.withdrawal_status NOT NULL DEFAULT 'received',
  refunded_at timestamptz,
  cgv_version text,
  source text NOT NULL DEFAULT 'owner_space',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS withdrawal_requests_user_idx ON public.withdrawal_requests (user_id);
CREATE INDEX IF NOT EXISTS withdrawal_requests_status_idx ON public.withdrawal_requests (status);
CREATE INDEX IF NOT EXISTS withdrawal_requests_requested_idx ON public.withdrawal_requests (requested_at DESC);

-- Historique immuable (pas de UPDATE/DELETE côté app)
CREATE TABLE IF NOT EXISTS public.withdrawal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  withdrawal_id uuid NOT NULL REFERENCES public.withdrawal_requests(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  message text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS withdrawal_events_wd_idx ON public.withdrawal_events (withdrawal_id, created_at);

-- Consentements d'exécution anticipée (garde pet-sitter / missions)
CREATE TABLE IF NOT EXISTS public.early_performance_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  contract_type text NOT NULL,
  contract_ref text,
  request_early boolean NOT NULL DEFAULT false,
  acknowledge_full_loss boolean NOT NULL DEFAULT false,
  cgv_version text,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  ip text,
  user_agent text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.early_performance_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "withdrawal_select_own_or_admin" ON public.withdrawal_requests;
CREATE POLICY "withdrawal_select_own_or_admin" ON public.withdrawal_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "withdrawal_insert_own" ON public.withdrawal_requests;
CREATE POLICY "withdrawal_insert_own" ON public.withdrawal_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "withdrawal_update_admin" ON public.withdrawal_requests;
CREATE POLICY "withdrawal_update_admin" ON public.withdrawal_requests
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "withdrawal_events_select" ON public.withdrawal_events;
CREATE POLICY "withdrawal_events_select" ON public.withdrawal_events
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.withdrawal_requests w
      WHERE w.id = withdrawal_id AND w.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "withdrawal_events_insert_admin" ON public.withdrawal_events;
CREATE POLICY "withdrawal_events_insert_admin" ON public.withdrawal_events
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR actor_id = auth.uid());

DROP POLICY IF EXISTS "early_perf_select_own" ON public.early_performance_consents;
CREATE POLICY "early_perf_select_own" ON public.early_performance_consents
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "early_perf_insert_own" ON public.early_performance_consents;
CREATE POLICY "early_perf_insert_own" ON public.early_performance_consents
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_admin());
