import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Minus, Plus, ShoppingCart } from 'lucide-react'
import { ShopShell } from '@/components/layout/ShopShell'
import { PageSEO } from '@/components/seo/PageSEO'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/utils'
import {
  categoryLabel,
  animalTargetLabel,
  formatShopPrice,
  getProductBySlug,
  shopProductTracksStock,
} from '@/lib/shop/catalog'
import { useShopCart } from '@/lib/shop/cart'

export default function ShopProductPage() {
  const { slug } = useParams<{ slug: string }>()
  const { addItem, catalogReady } = useShopCart()
  const product = slug ? getProductBySlug(slug) : undefined
  const [quantity, setQuantity] = useState(1)
  const [size, setSize] = useState<string>('')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [added, setAdded] = useState(false)

  if (!catalogReady) {
    return (
      <ShopShell>
        <div className="font-[family-name:var(--font-shop)] max-w-3xl mx-auto px-4 py-20 text-center">
          <p className="text-slate-500">Chargement du produit…</p>
        </div>
      </ShopShell>
    )
  }

  if (!product) {
    return (
      <ShopShell>
        <div className="font-[family-name:var(--font-shop)] max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-3">Produit introuvable</h1>
          <p className="text-slate-600 mb-6">Ce produit n’existe pas ou n’est plus disponible.</p>
          <Link to="/boutique">
            <Button variant="outline" icon={ArrowLeft}>Retour à la boutique</Button>
          </Link>
        </div>
      </ShopShell>
    )
  }

  const catLabel = categoryLabel(product.category)
  const animalLabel = animalTargetLabel(product.animalTarget)
  const tracksStock = shopProductTracksStock(product.category)
  const outOfStock = tracksStock && product.stockQty <= 0
  const maxQty = tracksStock ? Math.min(20, Math.max(1, product.stockQty)) : 20

  const handleAddToCart = () => {
    const err = addItem(product.id, {
      quantity,
      size: product.sizesEnabled ? size : undefined,
    })
    if (err) {
      setFeedback(err)
      setAdded(false)
      return
    }
    setFeedback(null)
    setAdded(true)
  }

  return (
    <ShopShell>
      <div className="font-[family-name:var(--font-shop)]">
        <PageSEO
          title={product.name}
          description={product.shortDescription}
          path={`/boutique/${product.slug}`}
        />

        <section className="py-10 lg:py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <Link
              to="/boutique"
              className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-brand-600 mb-8"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à la boutique
            </Link>

            <div className="grid lg:grid-cols-2 gap-10 items-start">
              <Card padding="sm" className="overflow-hidden !p-0">
                <div className="aspect-square bg-brand-50">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.imageAlt}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-100 flex items-center justify-center p-6 text-center">
                      <p className="text-sm font-medium text-slate-500">{product.name}</p>
                    </div>
                  )}
                </div>
              </Card>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-600 mb-2">
                  {catLabel} · {animalLabel}
                </p>
                <h1 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-3">{product.name}</h1>
                <p className="text-3xl font-extrabold text-brand-700 mb-2">
                  {formatShopPrice(product.priceCents)}
                </p>
                {tracksStock ? (
                  <p className={`text-sm font-medium mb-6 ${outOfStock ? 'text-red-600' : 'text-slate-500'}`}>
                    {outOfStock ? 'Rupture de stock' : `${product.stockQty} en stock`}
                  </p>
                ) : (
                  <p className="text-sm font-medium text-brand-700 mb-6">Téléchargement numérique</p>
                )}

                <p className="text-slate-600 leading-relaxed mb-6">{product.description}</p>

                {product.retractationExcluded && (
                  <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6" role="note">
                    Ce produit est confectionné selon vos spécifications ou personnalisé à votre demande. Il ne bénéficie
                    donc pas du droit légal de rétractation, conformément à l’article L.221-28 du Code de la consommation.
                    Vos droits relatifs aux garanties légales restent applicables.
                  </p>
                )}
                {product.productKind === 'mixed_kit' && !product.retractationExcluded && (
                  <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 mb-6">
                    Kit mixte : le droit de rétractation s’apprécie article par article ; l’exception L.221-28
                    n’est pas appliquée automatiquement à l’ensemble du kit.
                  </p>
                )}

                {product.highlights.length > 0 && (
                  <ul className="space-y-2 mb-8">
                    {product.highlights.map(highlight => (
                      <li key={highlight} className="flex items-center gap-2 text-sm text-slate-700">
                        <Check className="w-4 h-4 text-brand-500 shrink-0" />
                        {highlight}
                      </li>
                    ))}
                  </ul>
                )}

                {product.sizesEnabled && (
                  <div className="mb-6">
                    <p className="text-sm font-semibold text-slate-800 mb-2">Taille</p>
                    <div className="flex flex-wrap gap-2">
                      {product.sizes.map(s => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => { setSize(s); setFeedback(null); setAdded(false) }}
                          className={cn(
                            'min-w-[3rem] px-3 py-2 rounded-lg text-sm font-semibold border transition-colors',
                            size === s
                              ? 'bg-brand-700 text-white border-brand-700'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300',
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4">
                  {!outOfStock && (
                    <div className="inline-flex items-center rounded-xl border border-slate-200 overflow-hidden">
                      <button
                        type="button"
                        aria-label="Diminuer la quantité"
                        className="p-3 hover:bg-brand-50 text-slate-600"
                        onClick={() => setQuantity(q => Math.max(1, q - 1))}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-12 text-center font-semibold text-slate-900">{quantity}</span>
                      <button
                        type="button"
                        aria-label="Augmenter la quantité"
                        className="p-3 hover:bg-brand-50 text-slate-600"
                        onClick={() => setQuantity(q => Math.min(maxQty, q + 1))}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <Button
                    size="lg"
                    icon={ShoppingCart}
                    onClick={handleAddToCart}
                    disabled={outOfStock}
                  >
                    {outOfStock ? 'Indisponible' : 'Ajouter au panier'}
                  </Button>

                  <Link to="/boutique/panier">
                    <Button variant="outline" size="lg">Voir le panier</Button>
                  </Link>
                </div>

                {feedback && (
                  <p className="text-sm text-amber-700 mt-4">{feedback}</p>
                )}
                {added && !feedback && (
                  <p className="text-sm text-brand-700 mt-4 font-medium">Ajouté au panier.</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </ShopShell>
  )
}
