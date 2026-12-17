-- À coller dans Supabase SQL Editor
-- Copie de supabase/migrations/051_emergency_auth_propose_mission.sql

ALTER TABLE public.partner_care_authorizations
  ADD COLUMN IF NOT EXISTS allow_securpats_search BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allow_rescue_solicit BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allow_referent_mandate BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.partner_care_authorizations
SET
  allow_securpats_search = TRUE,
  allow_rescue_solicit = TRUE,
  allow_referent_mandate = TRUE
WHERE allow_partner = TRUE
  AND allow_securpats_search = FALSE
  AND allow_rescue_solicit = FALSE
  AND allow_referent_mandate = FALSE;

ALTER TABLE public.pro_organizations
  ADD COLUMN IF NOT EXISTS can_propose_animal_mission BOOLEAN NOT NULL DEFAULT FALSE;
