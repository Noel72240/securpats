-- Branding institutionnel pro (SDIS / Gendarmerie) + traçabilité d'autorisation logo
-- Les emblèmes officiels de l'État / services ne peuvent être affichés
-- qu'avec autorisation écrite du service compétent.

ALTER TABLE public.pro_organizations
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS logo_mark TEXT,
  ADD COLUMN IF NOT EXISTS brand_primary TEXT,
  ADD COLUMN IF NOT EXISTS brand_secondary TEXT,
  ADD COLUMN IF NOT EXISTS logo_authorized BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS logo_authorization_ref TEXT,
  ADD COLUMN IF NOT EXISTS logo_authorized_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS legal_display_name TEXT;

COMMENT ON COLUMN public.pro_organizations.logo_url IS
  'URL du logo institutionnel fourni par l''organisme (uniquement si logo_authorized = true).';
COMMENT ON COLUMN public.pro_organizations.logo_mark IS
  'Clé de marque provisoire SécurPats (sdis|gendarmerie|generic) tant que le logo officiel n''est pas autorisé.';
COMMENT ON COLUMN public.pro_organizations.logo_authorized IS
  'true uniquement après dépôt d''une autorisation écrite d''usage du logo institutionnel.';
COMMENT ON COLUMN public.pro_organizations.logo_authorization_ref IS
  'Référence du courrier / convention d''autorisation d''usage du logo.';

-- Seed branding des orgs officielles (marque provisoire légale, pas logo État)
UPDATE public.pro_organizations
SET
  logo_mark = 'sdis',
  brand_primary = '#B91C1C',
  brand_secondary = '#F59E0B',
  legal_display_name = 'SDIS — partenaire SécurPats Secours',
  logo_authorized = FALSE,
  logo_url = NULL,
  updated_at = now()
WHERE kind = 'sdis'
  AND name ILIKE '%SDIS%';

UPDATE public.pro_organizations
SET
  kind = 'gendarmerie',
  logo_mark = 'gendarmerie',
  brand_primary = '#1E3A8A',
  brand_secondary = '#E2E8F0',
  legal_display_name = 'Gendarmerie — partenaire SécurPats Secours',
  logo_authorized = FALSE,
  logo_url = NULL,
  updated_at = now()
WHERE name ILIKE '%Gendarmerie%';
