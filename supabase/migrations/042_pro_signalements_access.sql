-- Les pros validés peuvent consulter et classer les signalements publics « à vérifier »

DROP POLICY IF EXISTS "pro_signalements_read" ON public.public_signalements;
CREATE POLICY "pro_signalements_read"
  ON public.public_signalements FOR SELECT TO authenticated
  USING (public.is_admin() OR public.is_pro_rescue());

DROP POLICY IF EXISTS "pro_signalements_update" ON public.public_signalements;
CREATE POLICY "pro_signalements_update"
  ON public.public_signalements FOR UPDATE TO authenticated
  USING (public.is_admin() OR public.is_pro_rescue())
  WITH CHECK (public.is_admin() OR public.is_pro_rescue());

COMMENT ON POLICY "pro_signalements_read" ON public.public_signalements IS
  'Pros habilités + admin : lecture des signalements publics.';
