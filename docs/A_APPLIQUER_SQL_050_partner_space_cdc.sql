-- À coller dans Supabase SQL Editor (projet SécurPats)
-- Copie de supabase/migrations/050_partner_space_cdc.sql

ALTER TABLE public.animal_partners
  ADD COLUMN IF NOT EXISTS home_commune JSONB,
  ADD COLUMN IF NOT EXISTS intervention_communes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS availability_calendar JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS immediate_mode TEXT NOT NULL DEFAULT 'unavailable'
    CHECK (immediate_mode IN ('immediate', 'appointment', 'unavailable')),
  ADD COLUMN IF NOT EXISTS immediate_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS accept_urgent BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS accept_night BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS max_animals INTEGER,
  ADD COLUMN IF NOT EXISTS acaced_doc_path TEXT,
  ADD COLUMN IF NOT EXISTS service_rates JSONB NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.animal_partners
SET immediate_mode = CASE availability_status
  WHEN 'available' THEN 'immediate'
  WHEN 'full' THEN 'appointment'
  ELSE 'unavailable'
END
WHERE immediate_mode = 'unavailable'
  AND availability_status IN ('available', 'full');
