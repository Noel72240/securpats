-- Identifiant de connexion pro (sans boîte mail réelle)
ALTER TABLE public.pro_profiles
  ADD COLUMN IF NOT EXISTS login_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS pro_profiles_login_id_unique_idx
  ON public.pro_profiles (login_id)
  WHERE login_id IS NOT NULL;

COMMENT ON COLUMN public.pro_profiles.login_id IS
  'Identifiant de connexion terrain (ex. sdis, gendarmerie) — pas une adresse email.';
