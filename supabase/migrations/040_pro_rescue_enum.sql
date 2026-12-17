-- Priorité 3 : valeur d'enum (doit être commitée avant usage — fichier séparé)
DO $$ BEGIN
  ALTER TYPE public.user_role ADD VALUE 'pro_rescue';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
