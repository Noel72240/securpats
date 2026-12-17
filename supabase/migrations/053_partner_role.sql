-- Rôle dédié partenaire animalier (compte créé uniquement par l’admin)

DO $$
BEGIN
  ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'partner';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
