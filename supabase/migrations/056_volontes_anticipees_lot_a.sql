-- Lot A — Volontés anticipées : situations, sans référent, brouillon + résolution multi-scope pro

ALTER TABLE public.advance_directives
  ADD COLUMN IF NOT EXISTS situations TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS no_referent BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_draft BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS document_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS document_number TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS content_hash TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN public.advance_directives.situations IS
  'Situations concernées (accident, hospitalisation, EHPAD, décès…).';
COMMENT ON COLUMN public.advance_directives.no_referent IS
  'Propriétaire déclare ne disposer d’aucun référent.';
COMMENT ON COLUMN public.advance_directives.is_draft IS
  'Brouillon non signé.';

DROP FUNCTION IF EXISTS public.pro_advance_directives_json(UUID);
DROP FUNCTION IF EXISTS public.pro_advance_directives_json(UUID, UUID);

-- Résolution multi-scope : pet précis > lot contenant le pet > tous
CREATE OR REPLACE FUNCTION public.pro_advance_directives_json(
  p_owner_id UUID,
  p_pet_id UUID DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_result JSON;
BEGIN
  -- 1) Scope exact pet:{id}
  IF p_pet_id IS NOT NULL THEN
    SELECT json_build_object(
      'priority_name', d.priority_name,
      'priority_phone', d.priority_phone,
      'priority_relation', d.priority_relation,
      'backup_name', d.backup_name,
      'backup_phone', d.backup_phone,
      'backup_relation', d.backup_relation,
      'tertiary_name', d.tertiary_name,
      'tertiary_phone', d.tertiary_phone,
      'tertiary_relation', d.tertiary_relation,
      'allow_partner_shelter', d.allow_partner_shelter,
      'allow_foster_family', d.allow_foster_family,
      'people_to_notify', d.people_to_notify,
      'special_instructions', d.special_instructions,
      'medication', d.medication,
      'feeding_habits', d.feeding_habits,
      'daily_habits', d.daily_habits,
      'veterinarian_info', d.veterinarian_info,
      'signed_full_name', d.signed_full_name,
      'signed_at', d.signed_at,
      'consent_accepted', d.consent_accepted,
      'situations', COALESCE(d.situations, '{}'),
      'no_referent', COALESCE(d.no_referent, FALSE),
      'scope_key', d.scope_key,
      'document_version', COALESCE(d.document_version, 1)
    )
    INTO v_result
    FROM public.advance_directives d
    WHERE d.owner_id = p_owner_id
      AND d.consent_accepted IS TRUE
      AND COALESCE(d.is_draft, FALSE) IS FALSE
      AND d.scope_key = 'pet:' || p_pet_id::text
    ORDER BY d.updated_at DESC
    LIMIT 1;

    IF v_result IS NOT NULL THEN
      RETURN v_result;
    END IF;

    -- 2) Lot pets:… contenant cet animal
    SELECT json_build_object(
      'priority_name', d.priority_name,
      'priority_phone', d.priority_phone,
      'priority_relation', d.priority_relation,
      'backup_name', d.backup_name,
      'backup_phone', d.backup_phone,
      'backup_relation', d.backup_relation,
      'tertiary_name', d.tertiary_name,
      'tertiary_phone', d.tertiary_phone,
      'tertiary_relation', d.tertiary_relation,
      'allow_partner_shelter', d.allow_partner_shelter,
      'allow_foster_family', d.allow_foster_family,
      'people_to_notify', d.people_to_notify,
      'special_instructions', d.special_instructions,
      'medication', d.medication,
      'feeding_habits', d.feeding_habits,
      'daily_habits', d.daily_habits,
      'veterinarian_info', d.veterinarian_info,
      'signed_full_name', d.signed_full_name,
      'signed_at', d.signed_at,
      'consent_accepted', d.consent_accepted,
      'situations', COALESCE(d.situations, '{}'),
      'no_referent', COALESCE(d.no_referent, FALSE),
      'scope_key', d.scope_key,
      'document_version', COALESCE(d.document_version, 1)
    )
    INTO v_result
    FROM public.advance_directives d
    WHERE d.owner_id = p_owner_id
      AND d.consent_accepted IS TRUE
      AND COALESCE(d.is_draft, FALSE) IS FALSE
      AND d.scope_key LIKE 'pets:%'
      AND p_pet_id::text = ANY (d.pet_ids)
    ORDER BY cardinality(d.pet_ids) ASC, d.updated_at DESC
    LIMIT 1;

    IF v_result IS NOT NULL THEN
      RETURN v_result;
    END IF;
  END IF;

  -- 3) Tous les animaux / fallback dernière signée
  SELECT json_build_object(
    'priority_name', d.priority_name,
    'priority_phone', d.priority_phone,
    'priority_relation', d.priority_relation,
    'backup_name', d.backup_name,
    'backup_phone', d.backup_phone,
    'backup_relation', d.backup_relation,
    'tertiary_name', d.tertiary_name,
    'tertiary_phone', d.tertiary_phone,
    'tertiary_relation', d.tertiary_relation,
    'allow_partner_shelter', d.allow_partner_shelter,
    'allow_foster_family', d.allow_foster_family,
    'people_to_notify', d.people_to_notify,
    'special_instructions', d.special_instructions,
    'medication', d.medication,
    'feeding_habits', d.feeding_habits,
    'daily_habits', d.daily_habits,
    'veterinarian_info', d.veterinarian_info,
    'signed_full_name', d.signed_full_name,
    'signed_at', d.signed_at,
    'consent_accepted', d.consent_accepted,
    'situations', COALESCE(d.situations, '{}'),
    'no_referent', COALESCE(d.no_referent, FALSE),
    'scope_key', d.scope_key,
    'document_version', COALESCE(d.document_version, 1)
  )
  INTO v_result
  FROM public.advance_directives d
  WHERE d.owner_id = p_owner_id
    AND d.consent_accepted IS TRUE
    AND COALESCE(d.is_draft, FALSE) IS FALSE
  ORDER BY
    CASE
      WHEN d.scope_key = 'all' OR cardinality(COALESCE(d.pet_ids, '{}')) = 0 THEN 0
      WHEN p_pet_id IS NOT NULL AND p_pet_id::text = ANY (d.pet_ids) THEN 1
      ELSE 2
    END,
    d.updated_at DESC
  LIMIT 1;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_pro_pet_rescue(token TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pet public.pets%ROWTYPE;
  v_owner public.profiles%ROWTYPE;
  v_refs JSON;
  v_directives JSON;
BEGIN
  IF NOT (public.is_admin() OR public.is_pro_rescue()) THEN
    RAISE EXCEPTION 'Accès réservé aux professionnels habilités';
  END IF;

  PERFORM public.pro_assert_aal2_if_required();

  SELECT * INTO v_pet FROM public.pets WHERE qr_token = token LIMIT 1;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_owner FROM public.profiles WHERE id = v_pet.owner_id LIMIT 1;

  SELECT COALESCE(json_agg(json_build_object(
    'priority', r.priority,
    'first_name', r.first_name,
    'last_name', r.last_name,
    'phone', r.phone,
    'email', r.email
  ) ORDER BY r.priority), '[]'::json)
  INTO v_refs
  FROM public.referents r
  WHERE r.owner_id = v_pet.owner_id;

  v_directives := public.pro_advance_directives_json(v_pet.owner_id, v_pet.id);

  PERFORM public.log_pro_access(
    'view_pet_rescue',
    'pet',
    token,
    v_pet.id,
    v_pet.owner_id,
    jsonb_build_object(
      'pet_name', v_pet.name,
      'has_directives', v_directives IS NOT NULL
    )
  );

  RETURN json_build_object(
    'pet', json_build_object(
      'id', v_pet.id,
      'name', v_pet.name,
      'species', v_pet.species,
      'breed', v_pet.breed,
      'sex', v_pet.sex,
      'birth_date', v_pet.birth_date,
      'weight', v_pet.weight,
      'photo', v_pet.photo,
      'allergies', v_pet.allergies,
      'treatments', v_pet.treatments,
      'special_instructions', v_pet.special_instructions,
      'diet', v_pet.diet,
      'vet_name', v_pet.vet_name,
      'vet_phone', v_pet.vet_phone,
      'vet_address', v_pet.vet_address,
      'identification_number', v_pet.identification_number,
      'qr_token', v_pet.qr_token
    ),
    'owner', CASE WHEN v_owner.id IS NULL THEN NULL ELSE json_build_object(
      'first_name', v_owner.first_name,
      'last_name', left(COALESCE(v_owner.last_name, ''), 1) || '.',
      'phone', v_owner.phone
    ) END,
    'referents', v_refs,
    'advance_directives', v_directives,
    'can_trigger_alert', (public.is_admin() OR public.pro_permission_level() IN ('alert', 'org_admin'))
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.pro_advance_directives_json(UUID, UUID) TO authenticated;
