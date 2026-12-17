/** Contenu du kit physique SécurPats (retour client 03/12/2026). */
export const SECURPATS_KIT_ITEMS = [
  '1 sticker voiture',
  '1 sticker maison ou portail',
  '1 carte d’urgence portefeuille PVC',
  '1 porte-clés QR code',
  '1 médaille en inox pour animal',
] as const

export const KIT_SHOP_PATH = '/boutique?category=kits-securpats'

/** Produit boutique du kit d’inscription (réf. catalogue). */
export const KIT_PRODUCT_SLUG = 'kit-securpats-inscription'
export const KIT_PRODUCT_PATH = `/boutique/${KIT_PRODUCT_SLUG}`

/** Prix présentation kit (ajouté à l’abonnement — pas de stock). */
export const KIT_PRICE_WITH_MONTHLY = 24.9
export const KIT_PRICE_WITH_YEARLY = 22.9

export function formatKitPrice(euros: number): string {
  return `${euros.toFixed(2).replace('.', ',')} €`
}

export const KIT_WHY_COPY =
  'Le kit couvre uniquement les frais fournisseurs / fabrication / envoi des supports physiques. Ce n’est pas une marge « logicielle » : sans ces supports, le QR terrain et la carte d’urgence ne peuvent pas être collés ou portés.'

export const SUBSCRIPTION_WHY_COPY =
  'L’abonnement rémunère le temps passé à maintenir la plateforme : hébergement sécurisé, mises à jour, support, alertes d’urgence, stockage des fiches / documents, et coordination du dispositif de secours. SécurPats n’est pas une assurance. Sans abonnement actif, le compte ne peut pas rester opérationnel.'
