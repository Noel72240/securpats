-- Priorité 3 : comptes professionnels habilités, permissions, historique d'accès
-- Pas d'auto-inscription publique ; validation admin / organisme partenaire.
-- Prérequis : 040_pro_rescue_enum.sql (valeur enum commitée avant ce script)
CREATE TABLE IF NOT EXISTS public.pro_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'partenaire'
    CHECK (kind IN ('sdis', 'association', 'veterinaire', 'partenaire', 'autre')),
  city TEXT,
  contact_email TEXT,
  notes TEXT,
  validated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pro_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES public.pro_organizations(id) ON DELETE SET NULL,
  job_title TEXT,
  -- read = fiche seule ; alert = peut déclencher alerte ; org_admin = gestion org (futur)
  permission_level TEXT NOT NULL DEFAULT 'read'
    CHECK (permission_level IN ('read', 'alert', 'org_admin')),
  validated_at TIMESTAMPTZ,
  validated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  mfa_required BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pro_profiles_org_idx ON public.pro_profiles (org_id);
CREATE INDEX IF NOT EXISTS pro_profiles_validated_idx ON public.pro_profiles (validated_at);

CREATE TABLE IF NOT EXISTS public.pro_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  token_type TEXT CHECK (token_type IN ('pet', 'owner')),
  qr_token TEXT,
  pet_id UUID REFERENCES public.pets(id) ON DELETE SET NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pro_access_logs_user_idx
  ON public.pro_access_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS pro_access_logs_qr_idx
  ON public.pro_access_logs (qr_token, created_at DESC);

ALTER TABLE public.pro_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_access_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pro_orgs_admin_all" ON public.pro_organizations;
CREATE POLICY "pro_orgs_admin_all"
  ON public.pro_organizations FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "pro_orgs_pro_read_own" ON public.pro_organizations;
CREATE POLICY "pro_orgs_pro_read_own"
  ON public.pro_organizations FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pro_profiles pp
      WHERE pp.user_id = auth.uid() AND pp.org_id = pro_organizations.id
    )
  );

DROP POLICY IF EXISTS "pro_profiles_admin_all" ON public.pro_profiles;
CREATE POLICY "pro_profiles_admin_all"
  ON public.pro_profiles FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "pro_profiles_self_read" ON public.pro_profiles;
CREATE POLICY "pro_profiles_self_read"
  ON public.pro_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "pro_access_logs_admin_read" ON public.pro_access_logs;
CREATE POLICY "pro_access_logs_admin_read"
  ON public.pro_access_logs FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "pro_access_logs_self_read" ON public.pro_access_logs;
CREATE POLICY "pro_access_logs_self_read"
  ON public.pro_access_logs FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Helpers habilitation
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
    WHERE p.id = auth.uid()
      AND p.role = 'pro_rescue'
      AND pp.validated_at IS NOT NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.pro_permission_level()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT pp.permission_level
  FROM public.pro_profiles pp
  WHERE pp.user_id = auth.uid()
    AND pp.validated_at IS NOT NULL
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.log_pro_access(
  p_action TEXT,
  p_token_type TEXT DEFAULT NULL,
  p_qr_token TEXT DEFAULT NULL,
  p_pet_id UUID DEFAULT NULL,
  p_owner_id UUID DEFAULT NULL,
  p_meta JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.pro_access_logs (user_id, action, token_type, qr_token, pet_id, owner_id, meta)
  VALUES (auth.uid(), p_action, p_token_type, p_qr_token, p_pet_id, p_owner_id, COALESCE(p_meta, '{}'::jsonb));
END;
$$;

-- Fiche animal pour pro / admin (journalisée)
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
BEGIN
  IF NOT (public.is_admin() OR public.is_pro_rescue()) THEN
    RAISE EXCEPTION 'Accès réservé aux professionnels habilités';
  END IF;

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

  PERFORM public.log_pro_access(
    'view_pet_rescue',
    'pet',
    token,
    v_pet.id,
    v_pet.owner_id,
    jsonb_build_object('pet_name', v_pet.name)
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
    'can_trigger_alert', (public.is_admin() OR public.pro_permission_level() IN ('alert', 'org_admin'))
  );
END;
$$;

-- Bundle foyer pour pro / admin (journalisé)
CREATE OR REPLACE FUNCTION public.get_pro_owner_rescue(token TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner public.profiles%ROWTYPE;
  v_bundle JSON;
BEGIN
  IF NOT (public.is_admin() OR public.is_pro_rescue()) THEN
    RAISE EXCEPTION 'Accès réservé aux professionnels habilités';
  END IF;

  SELECT * INTO v_owner
  FROM public.profiles
  WHERE qr_token = token AND role = 'owner'
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_bundle := public.get_owner_rescue_bundle(token);

  PERFORM public.log_pro_access(
    'view_owner_rescue',
    'owner',
    token,
    NULL,
    v_owner.id,
    '{}'::jsonb
  );

  RETURN json_build_object(
    'bundle', v_bundle,
    'can_trigger_alert', (public.is_admin() OR public.pro_permission_level() IN ('alert', 'org_admin'))
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_pro_rescue() TO authenticated;
GRANT EXECUTE ON FUNCTION public.pro_permission_level() TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_pro_access(TEXT, TEXT, TEXT, UUID, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pro_pet_rescue(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pro_owner_rescue(TEXT) TO authenticated;

-- Restreindre les anciennes RPC : plus d'accès large aux comptes authentifiés non habilités
REVOKE EXECUTE ON FUNCTION public.get_pet_by_qr_token(TEXT) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.get_referents_by_qr_token(TEXT) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.get_owner_rescue_bundle(TEXT) FROM authenticated;

-- Admin + pro via les nouvelles RPC uniquement (get_owner_rescue_bundle reste appelable en SECURITY DEFINER interne)
GRANT EXECUTE ON FUNCTION public.get_pet_by_qr_token(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_referents_by_qr_token(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_owner_rescue_bundle(TEXT) TO service_role;

-- Autoriser les opérations service_role (auth.uid() NULL) pour créer des comptes pro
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
     AND NEW.role = 'admin'
     AND OLD.role IS DISTINCT FROM 'admin'
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Promotion admin interdite';
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON TABLE public.pro_organizations IS
  'Organismes partenaires (SDIS, associations…) — validation préalable avant comptes nominatifs.';
COMMENT ON TABLE public.pro_profiles IS
  'Profil pro habilité lié à un compte nominatif ; pas d’inscription publique.';
COMMENT ON TABLE public.pro_access_logs IS
  'Historique d’accès aux fiches QR par professionnels / admin.';

