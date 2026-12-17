-- Coordination des prises en charge (admin + secours habilités)

ALTER TABLE public.animal_partner_missions
  ADD COLUMN IF NOT EXISTS motif TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS urgency TEXT NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS professional_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS duration_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS extra_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS owner_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS animals_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pet_ids UUID[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS triggered_by UUID,
  ADD COLUMN IF NOT EXISTS triggered_by_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS triggered_by_role TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS status_log JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT con.conname
    FROM pg_constraint con
    WHERE con.conrelid = 'public.animal_partner_missions'::regclass
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.animal_partner_missions DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.animal_partner_missions
  DROP CONSTRAINT IF EXISTS animal_partner_missions_status_check;

ALTER TABLE public.animal_partner_missions
  ADD CONSTRAINT animal_partner_missions_status_check
  CHECK (status IN (
    'pending',
    'proposed',
    'accepted',
    'refused',
    'in_progress',
    'animal_secured',
    'completed',
    'cancelled'
  ));

DROP POLICY IF EXISTS "animal_partner_missions_access" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_admin" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_partner" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_owner_read" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_owner_insert" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_pro_insert" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_pro_read" ON public.animal_partner_missions;

CREATE POLICY "animal_partner_missions_admin" ON public.animal_partner_missions
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "animal_partner_missions_partner" ON public.animal_partner_missions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.id = animal_partner_missions.partner_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.id = animal_partner_missions.partner_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "animal_partner_missions_owner_read" ON public.animal_partner_missions
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY "animal_partner_missions_owner_insert" ON public.animal_partner_missions
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "animal_partner_missions_pro_insert" ON public.animal_partner_missions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_pro_rescue()
    AND triggered_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.pro_profiles pp
      JOIN public.pro_organizations o ON o.id = pp.org_id
      WHERE pp.user_id = auth.uid()
        AND pp.validated_at IS NOT NULL
        AND o.can_propose_animal_mission = TRUE
    )
  );

CREATE POLICY "animal_partner_missions_pro_read" ON public.animal_partner_missions
  FOR SELECT TO authenticated
  USING (public.is_pro_rescue() AND triggered_by = auth.uid());

DROP POLICY IF EXISTS "animal_partners_pro_read" ON public.animal_partners;
CREATE POLICY "animal_partners_pro_read" ON public.animal_partners
  FOR SELECT TO authenticated
  USING (
    public.is_pro_rescue()
    AND suspended_at IS NULL
    AND validated_at IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.pro_profiles pp
      JOIN public.pro_organizations o ON o.id = pp.org_id
      WHERE pp.user_id = auth.uid()
        AND o.can_propose_animal_mission = TRUE
    )
  );

CREATE OR REPLACE FUNCTION public.search_owners_for_care_mission(p_query TEXT)
RETURNS TABLE (
  id UUID,
  label TEXT,
  email TEXT,
  phone TEXT,
  pets JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_admin()
    OR (
      public.is_pro_rescue()
      AND EXISTS (
        SELECT 1
        FROM public.pro_profiles pp
        JOIN public.pro_organizations o ON o.id = pp.org_id
        WHERE pp.user_id = auth.uid()
          AND o.can_propose_animal_mission = TRUE
      )
    )
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF p_query IS NULL OR length(trim(p_query)) < 2 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    trim(both ' ' FROM concat_ws(' ', p.first_name, p.last_name)),
    p.email,
    COALESCE(p.phone, ''),
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', pet.id, 'name', pet.name) ORDER BY pet.name)
      FROM public.pets pet
      WHERE pet.owner_id = p.id
    ), '[]'::jsonb)
  FROM public.profiles p
  WHERE p.role = 'owner'
    AND (
      p.first_name ILIKE '%' || trim(p_query) || '%'
      OR p.last_name ILIKE '%' || trim(p_query) || '%'
      OR p.email ILIKE '%' || trim(p_query) || '%'
      OR trim(both ' ' FROM concat_ws(' ', p.first_name, p.last_name)) ILIKE '%' || trim(p_query) || '%'
    )
  ORDER BY p.last_name, p.first_name
  LIMIT 20;
END;
$$;

REVOKE ALL ON FUNCTION public.search_owners_for_care_mission(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_owners_for_care_mission(TEXT) TO authenticated;

UPDATE public.pro_organizations
SET can_propose_animal_mission = TRUE
WHERE kind IN ('sdis', 'gendarmerie');
