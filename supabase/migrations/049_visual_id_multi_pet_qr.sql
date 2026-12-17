-- SécurPats — Fiche visuelle animal + QR foyer multi-animaux + réponses référent
-- PDF améliorations cliente (déc. 2026)

-- ─── Colonnes fiche visuelle ────────────────────────────────
ALTER TABLE public.pets
  ADD COLUMN IF NOT EXISTS photo_profile TEXT,
  ADD COLUMN IF NOT EXISTS distinctive_marks TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS sp_code TEXT;

COMMENT ON COLUMN public.pets.photo_profile IS 'Photo de profil / corps entier (identification visuelle)';
COMMENT ON COLUMN public.pets.distinctive_marks IS 'Signes distinctifs (tache, oreille, cicatrice…)';
COMMENT ON COLUMN public.pets.sp_code IS 'Identifiant interne SécurPats (SP-01, SP-02…)';

CREATE SEQUENCE IF NOT EXISTS public.pets_sp_code_seq START WITH 1 INCREMENT BY 1;

CREATE UNIQUE INDEX IF NOT EXISTS pets_sp_code_uidx ON public.pets (sp_code) WHERE sp_code IS NOT NULL;

CREATE OR REPLACE FUNCTION public.assign_pet_sp_code()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  next_n bigint;
BEGIN
  IF NEW.sp_code IS NULL OR btrim(NEW.sp_code) = '' THEN
    next_n := nextval('public.pets_sp_code_seq');
    NEW.sp_code := 'SP-' || lpad(next_n::text, 2, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pets_assign_sp_code ON public.pets;
CREATE TRIGGER pets_assign_sp_code
  BEFORE INSERT ON public.pets
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_pet_sp_code();

-- Backfill animaux existants
DO $$
DECLARE
  r RECORD;
  n bigint;
BEGIN
  FOR r IN
    SELECT id FROM public.pets WHERE sp_code IS NULL OR btrim(sp_code) = '' ORDER BY created_at ASC
  LOOP
    n := nextval('public.pets_sp_code_seq');
    UPDATE public.pets SET sp_code = 'SP-' || lpad(n::text, 2, '0') WHERE id = r.id;
  END LOOP;
END $$;

-- ─── Réponses référent (dispo / plus tard / indispo) ────────
ALTER TABLE public.emergency_alert_confirmations
  ADD COLUMN IF NOT EXISTS response_status TEXT;

COMMENT ON COLUMN public.emergency_alert_confirmations.response_status IS
  'available | later | unavailable — réponse du référent';

-- ─── Résumé public QR foyer : liste visuelle minimale ───────
DROP FUNCTION IF EXISTS public.get_public_owner_qr_summary(TEXT);

CREATE OR REPLACE FUNCTION public.get_public_owner_qr_summary(token TEXT)
RETURNS TABLE (
  recognized boolean,
  kind text,
  pets_count integer,
  pets jsonb
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    true AS recognized,
    'owner'::text AS kind,
    (
      SELECT count(*)::integer
      FROM pets pt
      WHERE pt.owner_id = p.id
    ) AS pets_count,
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', pt.id,
          'name', left(pt.name, 40),
          'spCode', pt.sp_code,
          'sex', pt.sex,
          'species', left(pt.species, 40),
          'breed', left(COALESCE(pt.breed, ''), 40),
          'color', left(COALESCE(pt.color, ''), 40),
          'ageLabel', CASE
            WHEN pt.birth_date IS NULL THEN NULL
            ELSE trim(to_char(date_part('year', age(pt.birth_date::date)), 'FM999') || ' ans')
          END,
          'distinctiveMarks', left(COALESCE(pt.distinctive_marks, ''), 120),
          'photo', pt.photo,
          'photoProfile', pt.photo_profile
        )
        ORDER BY pt.created_at ASC
      )
      FROM pets pt
      WHERE pt.owner_id = p.id
    ), '[]'::jsonb) AS pets
  FROM profiles p
  WHERE p.qr_token = token AND p.role = 'owner'
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_owner_qr_summary(TEXT) TO anon, authenticated;

-- Preview confirmation : inclure response_status
CREATE OR REPLACE FUNCTION public.get_emergency_confirm_preview(p_token TEXT)
RETURNS JSON
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT json_build_object(
    'pet_name', a.pet_name,
    'description', a.description,
    'status', a.status,
    'referent_first_name', r.first_name,
    'referent_last_name', r.last_name,
    'already_confirmed', (c.confirmed_at IS NOT NULL),
    'alert_confirmed', (a.status = 'confirmed'),
    'confirmed_by', a.confirmed_referent_name,
    'response_status', c.response_status
  )
  FROM emergency_alert_confirmations c
  JOIN emergency_alerts a ON a.id = c.alert_id
  JOIN referents r ON r.id = c.referent_id
  WHERE c.confirm_token = p_token
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_emergency_confirm_preview(TEXT) TO anon, authenticated;
