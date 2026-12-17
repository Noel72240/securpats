-- Kit physique obligatoire à l’inscription (retour client 03/12/2026)

INSERT INTO public.shop_products (
  id,
  slug,
  name,
  short_description,
  description,
  price_cents,
  category,
  animal_target,
  image_url,
  image_alt,
  highlights,
  sizes_enabled,
  sizes,
  active,
  sort_order,
  parcel_size,
  stock_qty
) VALUES (
  'kit-securpats-inscription',
  'kit-securpats-inscription',
  'Kit SécurPats — inscription',
  'Kit physique obligatoire : stickers, carte PVC, porte-clés QR, médaille inox.',
  'Ce kit couvre les frais fournisseurs / fabrication / envoi des supports physiques. Contenu : 1 sticker voiture, 1 sticker maison ou portail, 1 carte d’urgence portefeuille PVC, 1 porte-clés QR code, 1 médaille en inox pour animal. Indispensable pour coller / porter les QR terrain et la carte d’urgence.',
  2990,
  'kits-securpats',
  'tous',
  '',
  'Kit physique SécurPats',
  ARRAY[
    '1 sticker voiture',
    '1 sticker maison ou portail',
    '1 carte d’urgence portefeuille PVC',
    '1 porte-clés QR code',
    '1 médaille en inox pour animal'
  ],
  FALSE,
  '{}',
  TRUE,
  1,
  'moyen',
  100
)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price_cents = EXCLUDED.price_cents,
  category = EXCLUDED.category,
  animal_target = EXCLUDED.animal_target,
  highlights = EXCLUDED.highlights,
  active = TRUE,
  sort_order = 1,
  parcel_size = COALESCE(EXCLUDED.parcel_size, public.shop_products.parcel_size),
  updated_at = NOW();

-- Aligne l’ancien kit-urgence sur la catégorie kits
UPDATE public.shop_products
SET category = 'kits-securpats',
    updated_at = NOW()
WHERE id = 'kit-urgence'
  AND category IS DISTINCT FROM 'kits-securpats';
