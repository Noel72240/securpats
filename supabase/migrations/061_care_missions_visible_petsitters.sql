-- Missions de prise en charge visibles pour les pet-sitters et partenaires
-- (propositions non assignées : partner_id IS NULL, status = pending)

ALTER TABLE public.animal_partner_missions
  ADD COLUMN IF NOT EXISTS claimed_by UUID REFERENCES public.profiles(id);

CREATE INDEX IF NOT EXISTS animal_partner_missions_claimed_by_idx
  ON public.animal_partner_missions (claimed_by);

CREATE INDEX IF NOT EXISTS animal_partner_missions_open_pool_idx
  ON public.animal_partner_missions (status, partner_id)
  WHERE partner_id IS NULL;

DROP POLICY IF EXISTS "animal_partner_missions_partner" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_partner_read" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_partner_update" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_partner_insert" ON public.animal_partner_missions;
DROP POLICY IF EXISTS "animal_partner_missions_petsitter_read" ON public.animal_partner_missions;

CREATE POLICY "animal_partner_missions_partner_read" ON public.animal_partner_missions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.user_id = auth.uid()
        AND p.suspended_at IS NULL
        AND (
          p.id = animal_partner_missions.partner_id
          OR (
            animal_partner_missions.partner_id IS NULL
            AND animal_partner_missions.claimed_by IS NULL
            AND animal_partner_missions.status = 'pending'
          )
        )
    )
  );

CREATE POLICY "animal_partner_missions_partner_insert" ON public.animal_partner_missions
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.id = animal_partner_missions.partner_id
        AND p.user_id = auth.uid()
        AND p.suspended_at IS NULL
    )
  );

CREATE POLICY "animal_partner_missions_partner_update" ON public.animal_partner_missions
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.id = animal_partner_missions.partner_id
        AND p.user_id = auth.uid()
        AND p.suspended_at IS NULL
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.animal_partners p
      WHERE p.id = animal_partner_missions.partner_id
        AND p.user_id = auth.uid()
        AND p.suspended_at IS NULL
    )
  );

CREATE POLICY "animal_partner_missions_petsitter_read" ON public.animal_partner_missions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.petsitter_profiles ps
      WHERE ps.user_id = auth.uid()
        AND ps.verified IS TRUE
    )
    AND (
      animal_partner_missions.claimed_by = auth.uid()
      OR (
        animal_partner_missions.partner_id IS NULL
        AND animal_partner_missions.claimed_by IS NULL
        AND animal_partner_missions.status = 'pending'
        AND COALESCE(animal_partner_missions.professional_type, '') IN ('', 'petsitter')
      )
    )
  );

CREATE OR REPLACE FUNCTION public.claim_care_mission(p_mission_id UUID)
RETURNS public.animal_partner_missions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec public.animal_partner_missions;
  partner_row public.animal_partners;
  actor_label TEXT;
  log JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT * INTO rec
  FROM public.animal_partner_missions
  WHERE id = p_mission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;

  IF rec.status NOT IN ('pending', 'proposed') THEN
    RAISE EXCEPTION 'not_claimable';
  END IF;

  SELECT * INTO partner_row
  FROM public.animal_partners
  WHERE user_id = auth.uid()
    AND suspended_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  SELECT trim(both ' ' FROM concat_ws(' ', first_name, last_name, email))
    INTO actor_label
  FROM public.profiles
  WHERE id = auth.uid();

  log := COALESCE(rec.status_log, '[]'::jsonb);
  log := log || jsonb_build_array(jsonb_build_object(
    'at', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'from', rec.status,
    'to', 'accepted',
    'by', COALESCE(NULLIF(actor_label, ''), 'professionnel')
  ));

  IF partner_row.id IS NOT NULL THEN
    IF rec.partner_id IS NOT NULL AND rec.partner_id <> partner_row.id THEN
      RAISE EXCEPTION 'forbidden';
    END IF;
    IF rec.partner_id IS NULL AND (rec.claimed_by IS NOT NULL OR rec.status <> 'pending') THEN
      RAISE EXCEPTION 'already_claimed';
    END IF;

    UPDATE public.animal_partner_missions
    SET
      partner_id = partner_row.id,
      claimed_by = auth.uid(),
      status = 'accepted',
      status_log = log,
      updated_at = now()
    WHERE id = rec.id
    RETURNING * INTO rec;

    RETURN rec;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.petsitter_profiles ps
    WHERE ps.user_id = auth.uid() AND ps.verified IS TRUE
  ) THEN
    IF rec.partner_id IS NOT NULL OR rec.claimed_by IS NOT NULL OR rec.status <> 'pending' THEN
      RAISE EXCEPTION 'already_claimed';
    END IF;
    IF COALESCE(rec.professional_type, '') NOT IN ('', 'petsitter') THEN
      RAISE EXCEPTION 'wrong_type';
    END IF;

    UPDATE public.animal_partner_missions
    SET
      claimed_by = auth.uid(),
      status = 'accepted',
      status_log = log,
      updated_at = now()
    WHERE id = rec.id
    RETURNING * INTO rec;

    RETURN rec;
  END IF;

  RAISE EXCEPTION 'forbidden';
END;
$$;

CREATE OR REPLACE FUNCTION public.update_care_mission_as_assignee(
  p_mission_id UUID,
  p_status TEXT
)
RETURNS public.animal_partner_missions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec public.animal_partner_missions;
  partner_row public.animal_partners;
  actor_label TEXT;
  log JSONB;
  allowed BOOLEAN := FALSE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF p_status NOT IN ('accepted', 'refused', 'in_progress', 'animal_secured', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;

  SELECT * INTO rec
  FROM public.animal_partner_missions
  WHERE id = p_mission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;

  SELECT * INTO partner_row
  FROM public.animal_partners
  WHERE user_id = auth.uid()
    AND suspended_at IS NULL
  LIMIT 1;

  IF partner_row.id IS NOT NULL AND rec.partner_id = partner_row.id THEN
    allowed := TRUE;
  END IF;
  IF rec.claimed_by = auth.uid() THEN
    allowed := TRUE;
  END IF;
  IF NOT allowed THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT trim(both ' ' FROM concat_ws(' ', first_name, last_name, email))
    INTO actor_label
  FROM public.profiles
  WHERE id = auth.uid();

  log := COALESCE(rec.status_log, '[]'::jsonb);
  log := log || jsonb_build_array(jsonb_build_object(
    'at', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'from', rec.status,
    'to', p_status,
    'by', COALESCE(NULLIF(actor_label, ''), 'professionnel')
  ));

  UPDATE public.animal_partner_missions
  SET
    status = p_status,
    status_log = log,
    updated_at = now()
  WHERE id = rec.id
  RETURNING * INTO rec;

  RETURN rec;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_care_mission(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_care_mission_as_assignee(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_care_mission(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_care_mission_as_assignee(UUID, TEXT) TO authenticated;
