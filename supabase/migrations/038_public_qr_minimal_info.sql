-- Sécurisation QR (note cliente 16/11/2026 — Priorité 1)
-- Page publique au scan : confirmation minimale, sans fiche / référents / consignes.

-- Résumé public pour un QR animal
CREATE OR REPLACE FUNCTION get_public_pet_qr_summary(token TEXT)
RETURNS TABLE (
  recognized boolean,
  kind text,
  display_name text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    true AS recognized,
    'pet'::text AS kind,
    left(p.name, 40) AS display_name
  FROM pets p
  WHERE p.qr_token = token
  LIMIT 1;
$$;

-- Résumé public pour un QR foyer
CREATE OR REPLACE FUNCTION get_public_owner_qr_summary(token TEXT)
RETURNS TABLE (
  recognized boolean,
  kind text,
  pets_count integer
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
    ) AS pets_count
  FROM profiles p
  WHERE p.qr_token = token AND p.role = 'owner'
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION get_public_pet_qr_summary(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_public_owner_qr_summary(TEXT) TO anon, authenticated;

-- Retirer l'exposition publique des fiches / référents complets (anon)
REVOKE EXECUTE ON FUNCTION get_pet_by_qr_token(TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION get_referents_by_qr_token(TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION get_owner_rescue_bundle(TEXT) FROM anon;

-- Conservés pour les comptes connectés (owner / pro / admin) si besoin
GRANT EXECUTE ON FUNCTION get_pet_by_qr_token(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_referents_by_qr_token(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_owner_rescue_bundle(TEXT) TO authenticated;
