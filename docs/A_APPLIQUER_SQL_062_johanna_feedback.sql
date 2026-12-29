-- Retour Johanna 29/12/2026 : refus pet-sitter, questionnaire transport,
-- dossier mission après acceptation, accès double pet-sitter / partenaire,
-- consignes d'accès au domicile.
-- À coller dans l'éditeur SQL Supabase si la migration 062 n'est pas encore appliquée.

ALTER TABLE public.petsitter_profiles
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS refusal_reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS refused_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transport_questionnaire JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.petsitter_profiles
  DROP CONSTRAINT IF EXISTS petsitter_profiles_verification_status_check;

ALTER TABLE public.petsitter_profiles
  ADD CONSTRAINT petsitter_profiles_verification_status_check
  CHECK (verification_status IN ('pending', 'verified', 'refused'));

UPDATE public.petsitter_profiles
SET verification_status = CASE WHEN verified THEN 'verified' ELSE 'pending' END
WHERE verification_status = 'pending' AND verified IS TRUE;

ALTER TABLE public.animal_partners
  ADD COLUMN IF NOT EXISTS transport_questionnaire JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS home_access_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS access_petsitter BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS access_partner BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.profiles
SET access_petsitter = TRUE
WHERE role = 'petsitter';

UPDATE public.profiles
SET access_partner = TRUE
WHERE role = 'partner';

UPDATE public.profiles p
SET access_petsitter = TRUE
WHERE EXISTS (
  SELECT 1 FROM public.petsitter_profiles ps WHERE ps.user_id = p.id
);

UPDATE public.profiles p
SET access_partner = TRUE
WHERE EXISTS (
  SELECT 1 FROM public.animal_partners ap
  WHERE ap.user_id = p.id AND ap.suspended_at IS NULL
);

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.role IS DISTINCT FROM OLD.role
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Modification du rôle interdite';
  END IF;

  IF TG_OP = 'UPDATE'
     AND (
       NEW.access_petsitter IS DISTINCT FROM OLD.access_petsitter
       OR NEW.access_partner IS DISTINCT FROM OLD.access_partner
     )
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Modification des accès professionnels interdite';
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.role = 'admin'
     AND OLD.role IS DISTINCT FROM 'admin'
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Promotion admin interdite';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_assigned_mission_dossier(p_kind TEXT, p_mission_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_owner_id UUID;
  v_pet_ids UUID[] := '{}';
  v_status TEXT;
  v_allowed BOOLEAN := FALSE;
  v_referent JSONB;
  v_pets JSONB;
  v_owner JSONB;
  v_notes TEXT := '';
  v_address TEXT := '';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise';
  END IF;

  IF p_kind = 'classic' THEN
    SELECT m.owner_id, ARRAY[m.pet_id], m.status::text, COALESCE(m.address, ''),
           (m.petsitter_id = v_uid AND m.status IN ('accepted', 'completed'))
      INTO v_owner_id, v_pet_ids, v_status, v_address, v_allowed
    FROM public.missions m
    WHERE m.id = p_mission_id;
  ELSIF p_kind = 'care' THEN
    SELECT m.owner_id,
           CASE
             WHEN m.pet_ids IS NOT NULL AND cardinality(m.pet_ids) > 0 THEN m.pet_ids
             WHEN m.pet_id IS NOT NULL THEN ARRAY[m.pet_id]
             ELSE '{}'::uuid[]
           END,
           m.status,
           COALESCE(m.location_text, ''),
           (
             m.status IN ('accepted', 'in_progress', 'animal_secured', 'completed')
             AND (
               m.claimed_by = v_uid
               OR EXISTS (
                 SELECT 1 FROM public.animal_partners ap
                 WHERE ap.id = m.partner_id
                   AND ap.user_id = v_uid
                   AND ap.suspended_at IS NULL
               )
             )
           )
      INTO v_owner_id, v_pet_ids, v_status, v_address, v_allowed
    FROM public.animal_partner_missions m
    WHERE m.id = p_mission_id;
  ELSE
    RAISE EXCEPTION 'Type de mission inconnu';
  END IF;

  IF v_owner_id IS NULL AND NOT COALESCE(v_allowed, FALSE) THEN
    RAISE EXCEPTION 'Mission introuvable';
  END IF;

  IF NOT COALESCE(v_allowed, FALSE) AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Dossier disponible uniquement après acceptation de la mission';
  END IF;

  SELECT jsonb_build_object(
    'first_name', r.first_name,
    'last_name', r.last_name,
    'phone', r.phone,
    'address', r.address,
    'relation', r.relation
  )
  INTO v_referent
  FROM public.referents r
  WHERE r.owner_id = v_owner_id
  ORDER BY r.priority
  LIMIT 1;

  SELECT jsonb_build_object(
    'first_name', p.first_name,
    'last_name', p.last_name,
    'phone', p.phone,
    'address', p.address,
    'home_access_notes', p.home_access_notes
  )
  INTO v_owner
  FROM public.profiles p
  WHERE p.id = v_owner_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', pet.id,
    'name', pet.name,
    'species', pet.species,
    'breed', pet.breed,
    'sex', pet.sex,
    'photo', pet.photo,
    'allergies', pet.allergies,
    'treatments', pet.treatments,
    'diet', pet.diet,
    'special_instructions', pet.special_instructions,
    'vet_name', pet.vet_name,
    'vet_phone', pet.vet_phone,
    'vet_address', pet.vet_address
  ) ORDER BY pet.name), '[]'::jsonb)
  INTO v_pets
  FROM public.pets pet
  WHERE pet.owner_id = v_owner_id
    AND (cardinality(v_pet_ids) = 0 OR pet.id = ANY (v_pet_ids));

  SELECT COALESCE(d.special_instructions, '')
  INTO v_notes
  FROM public.advance_directives d
  WHERE d.owner_id = v_owner_id
    AND d.consent_accepted IS TRUE
  ORDER BY d.updated_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'kind', p_kind,
    'mission_id', p_mission_id,
    'status', v_status,
    'referent', v_referent,
    'intervention_address', v_address,
    'owner', v_owner,
    'pets', v_pets,
    'care_notes', COALESCE(v_notes, '')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_assigned_mission_dossier(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_assigned_mission_dossier(TEXT, UUID) TO authenticated;
