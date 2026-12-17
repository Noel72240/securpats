-- Plan de protection animalier + orientations + annuaire (évolution espace propriétaire)
-- Ne pas exposer ces données via le QR public.

-- 1) Plan de protection (1 par propriétaire)
CREATE TABLE IF NOT EXISTS public.owner_protection_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'to_complete'
    CHECK (status IN (
      'to_complete', 'to_organize', 'request_sent', 'orientation_proposed',
      'awaiting_confirmation', 'solution_confirmed', 'to_update'
    )),
  situations TEXT[] NOT NULL DEFAULT '{}',
  temporary_solutions TEXT NOT NULL DEFAULT '',
  definitive_solutions TEXT NOT NULL DEFAULT '',
  securpats_recommendations TEXT NOT NULL DEFAULT '',
  oriented_organizations TEXT NOT NULL DEFAULT '',
  owner_notes TEXT NOT NULL DEFAULT '',
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id)
);

CREATE INDEX IF NOT EXISTS owner_protection_plans_status_idx
  ON public.owner_protection_plans (status);

ALTER TABLE public.owner_protection_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "opp_owner_rw" ON public.owner_protection_plans;
CREATE POLICY "opp_owner_rw" ON public.owner_protection_plans
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

-- 2) Dispositions en cas de décès (par animal)
CREATE TABLE IF NOT EXISTS public.pet_death_dispositions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  solutions TEXT[] NOT NULL DEFAULT '{}',
  chosen_name TEXT NOT NULL DEFAULT '',
  chosen_contact TEXT NOT NULL DEFAULT '',
  care_agreement TEXT NOT NULL DEFAULT 'unknown'
    CHECK (care_agreement IN ('yes', 'no', 'unknown', 'pending')),
  has_testamentary_provisions BOOLEAN NOT NULL DEFAULT false,
  notary_contact TEXT NOT NULL DEFAULT '',
  extra_info TEXT NOT NULL DEFAULT '',
  confirmation_doc_path TEXT,
  wants_securpats_support BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pet_id)
);

CREATE INDEX IF NOT EXISTS pet_death_dispositions_owner_idx
  ON public.pet_death_dispositions (owner_id);

ALTER TABLE public.pet_death_dispositions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pdd_owner_rw" ON public.pet_death_dispositions;
CREATE POLICY "pdd_owner_rw" ON public.pet_death_dispositions
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

-- 3) Demandes d'accompagnement SecurPats
CREATE TABLE IF NOT EXISTS public.owner_support_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.owner_protection_plans(id) ON DELETE SET NULL,
  situations TEXT[] NOT NULL DEFAULT '{}',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'oriented', 'closed')),
  urgent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS owner_support_requests_status_idx
  ON public.owner_support_requests (status, created_at DESC);

ALTER TABLE public.owner_support_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "osr_owner_insert_read" ON public.owner_support_requests;
CREATE POLICY "osr_owner_insert_read" ON public.owner_support_requests
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "osr_owner_insert" ON public.owner_support_requests;
CREATE POLICY "osr_owner_insert" ON public.owner_support_requests
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "osr_admin_update" ON public.owner_support_requests;
CREATE POLICY "osr_admin_update" ON public.owner_support_requests
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4) Annuaire d'orientation (admin only write; public contact fields readable by authenticated owners for proposed orientations)
CREATE TABLE IF NOT EXISTS public.orientation_directory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  structure_type TEXT NOT NULL DEFAULT 'other'
    CHECK (structure_type IN (
      'animal_protection_assoc', 'foundation', 'shelter', 'animal_retirement_home',
      'animal_boarding', 'equine_boarding', 'petsitter', 'notary',
      'financial_aid', 'isolation_support', 'social_support', 'other'
    )),
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  geo_zone TEXT NOT NULL DEFAULT '',
  species_accepted TEXT[] NOT NULL DEFAULT '{}',
  care_conditions TEXT NOT NULL DEFAULT '',
  financial_conditions TEXT NOT NULL DEFAULT '',
  situations_handled TEXT[] NOT NULL DEFAULT '{}',
  extra_info TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'referenced'
    CHECK (status IN ('referenced', 'official_partner')),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orientation_directory_type_idx
  ON public.orientation_directory (structure_type, active);

ALTER TABLE public.orientation_directory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "od_admin_all" ON public.orientation_directory;
CREATE POLICY "od_admin_all" ON public.orientation_directory
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5) Orientations proposées par SecurPats
CREATE TABLE IF NOT EXISTS public.owner_orientations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_id UUID REFERENCES public.owner_support_requests(id) ON DELETE SET NULL,
  directory_id UUID REFERENCES public.orientation_directory(id) ON DELETE SET NULL,
  org_name TEXT NOT NULL DEFAULT '',
  solution_summary TEXT NOT NULL DEFAULT '',
  contact_info TEXT NOT NULL DEFAULT '',
  known_conditions TEXT NOT NULL DEFAULT '',
  steps_to_take TEXT NOT NULL DEFAULT '',
  admin_comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'viewed', 'in_progress', 'confirmed', 'declined', 'closed')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS owner_orientations_owner_idx
  ON public.owner_orientations (owner_id, created_at DESC);

ALTER TABLE public.owner_orientations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "oo_owner_read" ON public.owner_orientations;
CREATE POLICY "oo_owner_read" ON public.owner_orientations
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "oo_owner_update_status" ON public.owner_orientations;
CREATE POLICY "oo_owner_update_status" ON public.owner_orientations
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "oo_admin_insert" ON public.owner_orientations;
CREATE POLICY "oo_admin_insert" ON public.owner_orientations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "oo_admin_delete" ON public.owner_orientations;
CREATE POLICY "oo_admin_delete" ON public.owner_orientations
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- Lecture limitée aux propriétaires pour les fiches d'orientation reçues
DROP POLICY IF EXISTS "od_owner_read_active" ON public.orientation_directory;
CREATE POLICY "od_owner_read_active" ON public.orientation_directory
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      active = true
      AND EXISTS (
        SELECT 1 FROM public.owner_orientations oo
        WHERE oo.directory_id = orientation_directory.id
          AND oo.owner_id = auth.uid()
      )
    )
  );

-- 6) Notes admin confidentielles (jamais visibles propriétaire / partenaires)
CREATE TABLE IF NOT EXISTS public.admin_case_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  related_type TEXT NOT NULL DEFAULT 'protection_plan',
  related_id UUID,
  note TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_case_notes_owner_idx
  ON public.admin_case_notes (owner_id, created_at DESC);

ALTER TABLE public.admin_case_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "acn_admin_only" ON public.admin_case_notes;
CREATE POLICY "acn_admin_only" ON public.admin_case_notes
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 7) Rappels d'actualisation (suivi simple)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS protection_plan_reminder_at TIMESTAMPTZ;

COMMENT ON TABLE public.owner_protection_plans IS
  'Plan de protection évolutif propriétaire — hors QR public.';
COMMENT ON TABLE public.pet_death_dispositions IS
  'Souhaits en cas de décès par animal — ne remplace pas un testament.';
COMMENT ON TABLE public.orientation_directory IS
  'Annuaire interne SecurPats — pas d’accès organisme au réseau complet.';
