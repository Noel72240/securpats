-- Sécurité : interdire l’auto-promotion admin via user_metadata à l’inscription.
-- Les comptes admin se créent uniquement en base (SQL / dashboard), jamais via signUp.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _role public.user_role := 'owner';
  _marketing boolean := FALSE;
  _consent_at timestamptz;
  _meta_role text := lower(COALESCE(NEW.raw_user_meta_data->>'role', ''));
BEGIN
  -- Jamais « admin » depuis les metadata client (clé anon / signUp).
  IF _meta_role IN ('owner', 'petsitter', 'foster_family', 'volunteer') THEN
    _role := _meta_role::public.user_role;
  ELSE
    _role := 'owner';
  END IF;

  IF NEW.raw_user_meta_data ? 'marketing_opt_in' THEN
    _marketing := COALESCE((NEW.raw_user_meta_data->>'marketing_opt_in')::boolean, FALSE);
  END IF;

  IF COALESCE(NEW.raw_user_meta_data->>'consent_accepted_at', '') <> '' THEN
    _consent_at := (NEW.raw_user_meta_data->>'consent_accepted_at')::timestamptz;
  ELSE
    _consent_at := NOW();
  END IF;

  INSERT INTO public.profiles (
    id, email, first_name, last_name, phone, role,
    consent_accepted_at, consent_version, marketing_opt_in
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    _role,
    _consent_at,
    COALESCE(NEW.raw_user_meta_data->>'consent_version', ''),
    _marketing
  )
  ON CONFLICT (id) DO UPDATE SET
    first_name = EXCLUDED.first_name,
    last_name = EXCLUDED.last_name,
    phone = EXCLUDED.phone,
    consent_accepted_at = EXCLUDED.consent_accepted_at,
    consent_version = EXCLUDED.consent_version,
    marketing_opt_in = EXCLUDED.marketing_opt_in;
    -- role volontairement NON mis à jour ici (évite escalation)

  RETURN NEW;
EXCEPTION
  WHEN others THEN
    RAISE LOG 'handle_new_user failed for %: %', NEW.id, SQLERRM;
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres, service_role;

-- Empêcher un utilisateur de s’attribuer le rôle admin via UPDATE profil
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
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

DROP TRIGGER IF EXISTS profiles_prevent_role_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();
