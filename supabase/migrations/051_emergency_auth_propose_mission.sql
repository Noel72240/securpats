-- 051 — Autorisations d’urgence anticipées + proposition de mission (retours Johanna 10/12/2026)

ALTER TABLE public.partner_care_authorizations
  ADD COLUMN IF NOT EXISTS allow_securpats_search BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allow_rescue_solicit BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allow_referent_mandate BOOLEAN NOT NULL DEFAULT FALSE;

-- Alignement : si allow_partner déjà vrai, activer les 3 cases par défaut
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

COMMENT ON COLUMN public.pro_organizations.can_propose_animal_mission IS
  'Active « Proposer une mission animalière » pour les agents de cette org (pilote admin puis SDIS/gendarmerie).';

COMMENT ON COLUMN public.partner_care_authorizations.allow_securpats_search IS
  'Proprio autorise SecurPats à rechercher un pro animalier';
COMMENT ON COLUMN public.partner_care_authorizations.allow_rescue_solicit IS
  'Proprio autorise les secours habilités à solliciter un partenaire';
COMMENT ON COLUMN public.partner_care_authorizations.allow_referent_mandate IS
  'Proprio autorise ses référents mandatés à commander une prestation';
