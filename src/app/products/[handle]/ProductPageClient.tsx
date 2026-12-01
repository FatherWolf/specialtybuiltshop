'use client'

import { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Check, ChevronRight, Minus, Plus, ShoppingCart } from 'lucide-react'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { useCart } from '@/contexts/CartContext'
import { formatPrice } from '@/lib/format'
import {
  CUSTOM_TEXT_MAX,
  DEFAULT_VARIANT_TITLE,
  isCustomizable,
  isVariantAvailable,
  type Product,
  type ProductVariant,
} from '@/lib/product'

/**
 * Interactive half of the product page: gallery, option picker,
 * customization box, quantity, and Add to Cart. The server half
 * (page.tsx) fetches the product and hands it in fully loaded, so there's
 * no loading spinner — the page arrives ready to buy from.
 */
export default function ProductPageClient({ product }: { product: Product }) {
  const { addItem } = useCart()
  const { images, variants } = product
  const customizable = isCustomizable(product)

  // Pre-select the first IN-STOCK variant. Falling back to the first variant
  // overall keeps price/details visible even when every option is sold out
  // (Add to Cart is disabled in that case).
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    () => variants.find(isVariantAvailable) ?? variants[0] ?? null
  )
  const [selectedImage, setSelectedImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [customText, setCustomText] = useState('')

  const canAdd = !!selectedVariant && isVariantAvailable(selectedVariant)
  const price =
    selectedVariant?.price ?? product.priceRange?.minVariantPrice?.amount

  // A product with no options has one variant Shopify titles "Default
  // Title" — a single meaningless button. Only show the picker when there's
  // a real choice to make.
  const showVariantPicker =
    variants.length > 1 ||
    (variants.length === 1 && variants[0].title !== DEFAULT_VARIANT_TITLE)

  const handleAddToCart = () => {
    if (!selectedVariant || !canAdd) return

    // Only attach customization when this product opted in via tag AND the
    // buyer actually typed something.
    const trimmedCustom = customizable ? customText.trim() : ''

    addItem({
      // Custom text is part of the identity: the same variant ordered with
      // two different finishes must be two distinct cart lines, so the id
      // has to differ too (removeItem/updateQuantity key off it).
      id: trimmedCustom
        ? `${product.id}-${selectedVariant.id}-${trimmedCustom}`
        : `${product.id}-${selectedVariant.id}`,
      variantId: selectedVariant.id,
      title: product.title,
      price: selectedVariant.price,
      quantity,
      image: images[0]?.src,
      ...(trimmedCustom ? { customText: trimmedCustom } : {}),
    })
    // Confirmation is shown by <CartToast /> in the root layout, which
    // reacts to the notification addItem sets. The buyer stays on the page.
  }

  const activeImage = images[selectedImage] ?? images[0]

  return (
    <div className="min-h-screen bg-gray-900">
      <Header />

      {/* Same purple → blue → teal wash as the home page hero, toned down a
          notch so long descriptions stay easy to read on top of it. */}
      <div className="bg-gradient-to-br from-purple-900/70 via-blue-950/60 to-teal-900/50">
      <main className="container mx-auto px-4 sm:px-6 max-w-6xl py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 sm:mb-8 text-sm text-gray-300">
          <ol className="flex items-center flex-wrap gap-1">
            <li>
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="w-4 h-4" />
            </li>
            <li>
              <Link
                href="/shop?category=all"
                className="hover:text-white transition-colors"
              >
                Shop
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="w-4 h-4" />
            </li>
            <li
              className="text-gray-200 truncate max-w-[60vw] sm:max-w-md"
              aria-current="page"
            >
              {product.title}
            </li>
          </ol>
        </nav>

        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Image Gallery */}
          <div className="space-y-4">
            <div className="aspect-square bg-slate-100 rounded-2xl overflow-hidden ring-1 ring-purple-400/30 shadow-2xl shadow-purple-950/60">
              {activeImage ? (
                <img
                  src={activeImage.src}
                  alt={activeImage.alt || product.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
                  <ShoppingCart className="w-24 h-24 text-slate-400" />
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {images.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() => setSelectedImage(index)}
                    aria-label={`Show image ${index + 1} of ${images.length}`}
                    aria-pressed={selectedImage === index}
                    className={`aspect-square bg-slate-100 rounded-lg overflow-hidden border-2 transition-colors ${
                      selectedImage === index
                        ? 'border-teal-400'
                        : 'border-transparent hover:border-purple-400/60'
                    }`}
                  >
                    <img
                      src={image.src}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details — frosted dark card, like the home page's
              product cards, so text has solid contrast over the gradient.
              h-fit keeps it from stretching to the gallery's height. */}
          <div className="space-y-6 h-fit bg-gray-900/60 backdrop-blur-sm border border-purple-500/20 rounded-2xl p-5 sm:p-8 shadow-xl">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold mb-3 leading-tight bg-gradient-to-r from-purple-300 to-teal-300 bg-clip-text text-transparent">
                {product.title}
              </h1>
              <div className="text-3xl font-bold text-teal-400 mb-2">
                ${formatPrice(price)}
              </div>
              <div className="text-sm">
                {canAdd ? (
                  <span className="text-green-400 flex items-center">
                    <Check className="w-4 h-4 mr-1" />
                    In Stock
                  </span>
                ) : (
                  <span className="text-red-400 flex items-center font-medium">
                    Out of Stock
                  </span>
                )}
              </div>
            </div>

            {/* Variant Options */}
            {showVariantPicker && (
              <div>
                <h2 className="font-semibold mb-3 text-white">Options:</h2>
                <div className="flex flex-wrap gap-3">
                  {variants.map((variant) => {
                    const available = isVariantAvailable(variant)
                    const selected = selectedVariant?.id === variant.id
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => available && setSelectedVariant(variant)}
                        disabled={!available}
                        aria-pressed={selected}
                        title={
                          available
                            ? variant.title
                            : `${variant.title} — out of stock`
                        }
                        className={`flex items-center px-4 py-2 border-2 rounded-lg font-medium transition-all ${
                          !available
                            ? 'border-gray-700 bg-gray-900/40 text-gray-500 line-through cursor-not-allowed'
                            : selected
                              ? 'border-teal-400 bg-purple-600/40 text-white'
                              : 'border-purple-500/30 bg-gray-900/40 hover:border-purple-400 text-gray-200 hover:text-white'
                        }`}
                      >
                        <span>{variant.title}</span>
                        {!available && (
                          <span className="text-[10px] uppercase tracking-wide text-red-400 ml-2 no-underline font-semibold">
                            Sold out
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Customization box — only for products tagged "customizable"
                in Shopify. Text rides along to the Shopify order as a
                line-item property so the shop sees exactly what the buyer
                asked for. */}
            {customizable && (
              <div>
                <label
                  htmlFor="product-custom-text"
                  className="block font-semibold mb-2 text-white"
                >
                  Customize It{' '}
                  <span className="font-normal text-gray-400 text-sm">
                    (optional)
                  </span>
                </label>
                <p className="text-sm text-gray-400 mb-3 leading-relaxed">
                  Powder coat color, engraving text, or any special
                  instructions for your build. Leave blank for the standard
                  finish.
                </p>
                <textarea
                  id="product-custom-text"
                  value={customText}
                  onChange={(e) =>
                    setCustomText(e.target.value.slice(0, CUSTOM_TEXT_MAX))
                  }
                  maxLength={CUSTOM_TEXT_MAX}
                  rows={3}
                  placeholder="e.g. Gloss black powder coat, satin clear on the logo"
                  className="w-full px-4 py-3 bg-gray-900/70 border border-purple-500/30 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-y"
                />
                <div className="flex justify-end mt-1">
                  <span
                    className={`text-xs ${
                      customText.length >= CUSTOM_TEXT_MAX
                        ? 'text-yellow-400'
                        : 'text-gray-500'
                    }`}
                  >
                    {customText.length}/{CUSTOM_TEXT_MAX}
                  </span>
                </div>
              </div>
            )}

            {/* Quantity Selector */}
            <div>
              <h2 className="font-semibold mb-3 text-white">Quantity:</h2>
              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2 border border-purple-500/30 bg-gray-900/40 rounded-lg hover:border-purple-400 transition-colors text-gray-200"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  className="w-12 text-center font-semibold text-white"
                  aria-live="polite"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="p-2 border border-purple-500/30 bg-gray-900/40 rounded-lg hover:border-purple-400 transition-colors text-gray-200"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Add to Cart */}
            <motion.button
              type="button"
              onClick={handleAddToCart}
              whileHover={canAdd ? { scale: 1.02 } : {}}
              whileTap={canAdd ? { scale: 0.98 } : {}}
              disabled={!canAdd}
              className="w-full bg-gradient-to-r from-purple-500 to-teal-600 hover:from-purple-600 hover:to-teal-700 disabled:from-gray-700 disabled:to-gray-700 disabled:text-gray-400 disabled:cursor-not-allowed text-white px-6 py-4 rounded-full font-semibold text-lg transition-all duration-300 flex items-center justify-center space-x-2 shadow-xl"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>{canAdd ? 'Add to Cart' : 'Out of Stock'}</span>
            </motion.button>

            <p className="text-center text-sm text-gray-400">
              Secure checkout powered by Shopify
            </p>

            {/* Description — sits in the buy column so fitment details are
                right next to Add to Cart instead of below the fold. */}
            {product.body_html && (
              <div className="border-t border-purple-500/20 pt-6">
                <h2 className="text-xl font-bold text-white mb-4">
                  Product Details
                </h2>
                {/* Description HTML is authored by the store owner in
                    Shopify Admin — trusted content, not user input — so
                    rendering it directly is safe. Styled via child selectors
                    since the Tailwind typography plugin isn't installed. */}
                <div
                  className="text-gray-300 leading-relaxed [&_p]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_li]:mb-1 [&_strong]:text-white [&_b]:text-white [&_a]:text-teal-400 [&_a]:underline [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:text-white [&_h1]:mt-6 [&_h1]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-white [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:font-semibold [&_h3]:text-white [&_h3]:mt-4 [&_h3]:mb-2 [&_table]:w-full [&_table]:mb-4 [&_td]:border [&_td]:border-gray-700 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-gray-700 [&_th]:px-2 [&_th]:py-1"
                  dangerouslySetInnerHTML={{ __html: product.body_html }}
                />
              </div>
            )}
          </div>
        </div>
      </main>
      </div>

      <Footer />
    </div>
  )
}
