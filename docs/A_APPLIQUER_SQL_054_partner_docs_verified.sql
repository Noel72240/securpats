-- À coller dans Supabase → SQL Editor → Run
-- Suivi vérification justificatifs partenaires (SIRET / RC / ACACED)

ALTER TABLE public.animal_partners
  ADD COLUMN IF NOT EXISTS docs_verified_at TIMESTAMPTZ;

COMMENT ON COLUMN public.animal_partners.docs_verified_at IS
  'Date à laquelle un admin a vérifié SIRET + RC pro + ACACED.';
