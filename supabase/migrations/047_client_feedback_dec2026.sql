-- Retour client 03/12/2026 : directives par animal, référents liés, autorisation partenaire + plafond

-- 1) Directives : plusieurs jeux par propriétaire (1 par animal ou lot)
ALTER TABLE public.advance_directives
  DROP CONSTRAINT IF EXISTS advance_directives_owner_id_key;

ALTER TABLE public.advance_directives
  ADD COLUMN IF NOT EXISTS scope_key TEXT;

UPDATE public.advance_directives
SET scope_key = CASE
  WHEN pet_ids IS NULL OR cardinality(pet_ids) = 0 THEN 'all'
  WHEN cardinality(pet_ids) = 1 THEN 'pet:' || pet_ids[1]
  ELSE 'pets:' || array_to_string(pet_ids, ',')
END
WHERE scope_key IS NULL;

ALTER TABLE public.advance_directives
  ALTER COLUMN scope_key SET DEFAULT 'all';

ALTER TABLE public.advance_directives
  ALTER COLUMN scope_key SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS advance_directives_owner_scope_uidx
  ON public.advance_directives (owner_id, scope_key);

-- 2) Référents rattachables à des animaux (vide = tous)
ALTER TABLE public.referents
  ADD COLUMN IF NOT EXISTS pet_ids TEXT[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.referents.pet_ids IS
  'Animaux concernés ; vide = tous les animaux du propriétaire.';

-- 3) Autorisation partenaire animalier + plafond (par animal / foyer)
CREATE TABLE IF NOT EXISTS public.partner_care_authorizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pet_id UUID REFERENCES public.pets(id) ON DELETE CASCADE,
  -- NULL pet_id = autorisation foyer (tous animaux)
  allow_partner BOOLEAN NOT NULL DEFAULT FALSE,
  spending_cap_euros INTEGER,
  custom_cap_euros INTEGER,
  payer_name TEXT NOT NULL DEFAULT '',
  payer_phone TEXT NOT NULL DEFAULT '',
  payer_email TEXT NOT NULL DEFAULT '',
  payer_relation TEXT NOT NULL DEFAULT '',
  tariff_version TEXT NOT NULL DEFAULT '',
  tariff_accepted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS partner_care_auth_owner_pet_uidx
  ON public.partner_care_authorizations (owner_id, COALESCE(pet_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS public.partner_tariff_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body_md TEXT NOT NULL DEFAULT '',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4) Espace partenaires animaliers (fondation)
CREATE TABLE IF NOT EXISTS public.animal_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  siret TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  city TEXT,
  radius_km INTEGER,
  species_handled TEXT[] NOT NULL DEFAULT '{}',
  services TEXT[] NOT NULL DEFAULT '{}',
  insurance_doc_path TEXT,
  qualifications TEXT NOT NULL DEFAULT '',
  availability_status TEXT NOT NULL DEFAULT 'unavailable'
    CHECK (availability_status IN ('available', 'unavailable', 'full')),
  validated_at TIMESTAMPTZ,
  suspended_at TIMESTAMPTZ,
  pilot_partner BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.animal_partner_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID REFERENCES public.animal_partners(id) ON DELETE SET NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  pet_id UUID REFERENCES public.pets(id) ON DELETE SET NULL,
  authorization_id UUID REFERENCES public.partner_care_authorizations(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'in_progress', 'animal_secured', 'completed', 'cancelled')),
  estimated_cost_euros INTEGER,
  spending_cap_euros INTEGER,
  location_text TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.partner_care_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_tariff_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_partner_missions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "partner_care_auth_owner" ON public.partner_care_authorizations;
CREATE POLICY "partner_care_auth_owner" ON public.partner_care_authorizations
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "partner_tariffs_read" ON public.partner_tariff_schedules;
CREATE POLICY "partner_tariffs_read" ON public.partner_tariff_schedules
  FOR SELECT TO authenticated
  USING (active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "partner_tariffs_admin" ON public.partner_tariff_schedules;
CREATE POLICY "partner_tariffs_admin" ON public.partner_tariff_schedules
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "animal_partners_admin" ON public.animal_partners;
CREATE POLICY "animal_partners_admin" ON public.animal_partners
  FOR ALL TO authenticated
  USING (public.is_admin() OR user_id = auth.uid())
  WITH CHECK (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS "animal_partner_missions_access" ON public.animal_partner_missions;
CREATE POLICY "animal_partner_missions_access" ON public.animal_partner_missions
  FOR ALL TO authenticated
  USING (
    public.is_admin()
    OR owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.id = animal_partner_missions.partner_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.id = animal_partner_missions.partner_id AND p.user_id = auth.uid()
    )
  );

-- Barème v1 (placeholder — à valider juridiquement)
INSERT INTO public.partner_tariff_schedules (version, title, body_md, items, active, published_at)
VALUES (
  '2026-12-03',
  'Barème d’intervention partenaires animaliers (brouillon)',
  'Document indicatif. Les prestations sont facturées directement par le partenaire. SécurPats n’avance pas les frais et ne garantit pas le règlement.',
  '[
    {"code":"pickup","label":"Récupération urgence","from_euros":40,"to_euros":120},
    {"code":"transport","label":"Transport animalier","from_euros":30,"to_euros":90},
    {"code":"board_day","label":"Hébergement temporaire / jour","from_euros":25,"to_euros":60}
  ]'::jsonb,
  TRUE,
  now()
)
ON CONFLICT (version) DO NOTHING;
