-- Permettre l’upsert des justificatifs (owner / petsitter / caregiver / partner)
-- et l’upload admin pour le compte d’un utilisateur.
-- Sans policy UPDATE, un second envoi échoue silencieusement côté client.
-- Sans OR is_admin() sur INSERT, l’admin ne peut pas déposer les docs reçus hors app.

DROP POLICY IF EXISTS "petsitter_docs_insert" ON storage.objects;
CREATE POLICY "petsitter_docs_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'petsitter-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "petsitter_docs_update" ON storage.objects;
CREATE POLICY "petsitter_docs_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'petsitter-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  )
  WITH CHECK (
    bucket_id = 'petsitter-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );
