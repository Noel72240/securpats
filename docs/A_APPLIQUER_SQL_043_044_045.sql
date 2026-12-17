-- Comptes secours officiels : gendarmerie, directives anticipées pour pros, MFA AAL2, org validée
-- Prérequis : 041_pro_rescue_accounts.sql, 018_advance_directives.sql

-- 1) Type d'organisme : gendarmerie
ALTER TABLE public.pro_organizations
  DROP CONSTRAINT IF EXISTS pro_organizations_kind_check;

ALTER TABLE public.pro_organizations
  ADD CONSTRAINT pro_organizations_kind_check
  CHECK (kind IN ('sdis', 'gendarmerie', 'association', 'veterinaire', 'partenaire', 'autre'));

-- 2) Habilitation : profil validé + organisme validé (si lié)
CREATE OR REPLACE FUNCTION public.is_pro_rescue()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.pro_profiles pp ON pp.user_id = p.id
    LEFT JOIN public.pro_organizations o ON o.id = pp.org_id
    WHERE p.id = auth.uid()
      AND p.role = 'pro_rescue'
      AND pp.validated_at IS NOT NULL
      AND (pp.org_id IS NULL OR o.validated_at IS NOT NULL)
  );
$$;

CREATE OR REPLACE FUNCTION public.pro_mfa_required()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT pp.mfa_required
      FROM public.pro_profiles pp
      WHERE pp.user_id = auth.uid()
        AND pp.validated_at IS NOT NULL
      LIMIT 1
    ),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.pro_assert_aal2_if_required()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_admin() THEN
    RETURN;
  END IF;
  IF public.pro_mfa_required()
     AND COALESCE(auth.jwt() ->> 'aal', 'aal1') IS DISTINCT FROM 'aal2' THEN
    RAISE EXCEPTION 'Authentification à deux facteurs (2FA) requise';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.pro_advance_directives_json(p_owner_id UUID)
RETURNS JSON
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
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
        'consent_accepted', d.consent_accepted
      )
      FROM public.advance_directives d
      WHERE d.owner_id = p_owner_id
        AND d.consent_accepted IS TRUE
      LIMIT 1
    ),
    NULL
  );
$$;

-- 3) Fiche animal pro : référents + directives décès + MFA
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

  v_directives := public.pro_advance_directives_json(v_pet.owner_id);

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

-- 4) Fiche foyer pro : bundle + directives décès + MFA
CREATE OR REPLACE FUNCTION public.get_pro_owner_rescue(token TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner public.profiles%ROWTYPE;
  v_bundle JSON;
  v_directives JSON;
BEGIN
  IF NOT (public.is_admin() OR public.is_pro_rescue()) THEN
    RAISE EXCEPTION 'Accès réservé aux professionnels habilités';
  END IF;

  PERFORM public.pro_assert_aal2_if_required();

  SELECT * INTO v_owner
  FROM public.profiles
  WHERE qr_token = token AND role = 'owner'
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_bundle := public.get_owner_rescue_bundle(token);
  v_directives := public.pro_advance_directives_json(v_owner.id);

  PERFORM public.log_pro_access(
    'view_owner_rescue',
    'owner',
    token,
    NULL,
    v_owner.id,
    jsonb_build_object('has_directives', v_directives IS NOT NULL)
  );

  RETURN json_build_object(
    'bundle', v_bundle,
    'advance_directives', v_directives,
    'can_trigger_alert', (public.is_admin() OR public.pro_permission_level() IN ('alert', 'org_admin'))
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.pro_mfa_required() TO authenticated;
GRANT EXECUTE ON FUNCTION public.pro_assert_aal2_if_required() TO authenticated;
GRANT EXECUTE ON FUNCTION public.pro_advance_directives_json(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pro_pet_rescue(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pro_owner_rescue(TEXT) TO authenticated;

COMMENT ON FUNCTION public.pro_advance_directives_json(UUID) IS
  'Directives anticipees (deces) exposees uniquement via RPC pro SECURITY DEFINER.';

-- Identifiant de connexion pro
ALTER TABLE public.pro_profiles
  ADD COLUMN IF NOT EXISTS login_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS pro_profiles_login_id_unique_idx
  ON public.pro_profiles (login_id)
  WHERE login_id IS NOT NULL;

COMMENT ON COLUMN public.pro_profiles.login_id IS
  'Identifiant de connexion terrain (ex. sdis, gendarmerie).';

-- Rate-limit durable
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS rate_limit_buckets_reset_idx
  ON public.rate_limit_buckets (reset_at);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rate_limit_deny_all" ON public.rate_limit_buckets;
CREATE POLICY "rate_limit_deny_all"
  ON public.rate_limit_buckets
  FOR ALL
  TO authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

COMMENT ON TABLE public.rate_limit_buckets IS
  'Compteurs anti-abus partages (service_role).';