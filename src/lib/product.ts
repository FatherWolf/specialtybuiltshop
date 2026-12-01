/**
 * Client-safe product types and helpers shared by the product page and
 * product cards. No Shopify credentials or fetching here — see
 * shopify-server.ts for that.
 */

/** Normalized product shape produced by shopify-server.ts. */
export type ProductImage = {
  id: string
  src: string
  alt: string
}

export type ProductVariant = {
  id: string
  title: string
  price: string
  currency: string
  available: boolean
}

export type Product = {
  id: string
  title: string
  handle: string
  body_html: string
  description: string
  product_type: string
  tags: string[]
  images: ProductImage[]
  variants: ProductVariant[]
  priceRange: {
    minVariantPrice: { amount: string; currencyCode: string }
    maxVariantPrice: { amount: string; currencyCode: string }
  }
}

/** Shopify's placeholder title for the lone variant of a product that has
 *  no options. Not worth showing as a choice. */
export const DEFAULT_VARIANT_TITLE = 'Default Title'

/**
 * Treat a variant as available unless Shopify explicitly says it's not.
 * Different code paths normalize the field differently:
 *   - Storefront API (our default) → variant.available (boolean)
 *   - Mock fallback data            → variant.available (boolean)
 *   - Older shopify-buy SDK shape   → variant.availableForSale (boolean)
 * Anything missing/undefined defaults to available so we don't accidentally
 * mark legitimately-stocked items as sold out.
 */
export function isVariantAvailable(variant: any): boolean {
  if (!variant) return false
  if (variant.available === false) return false
  if (variant.availableForSale === false) return false
  return true
}

/**
 * Max characters accepted in the customization box.
 *
 * Matched to Shopify's 255-char cap on line-item attribute values. Keeping
 * the UI limit identical means what the buyer types is exactly what reaches
 * the order — no silent truncation between the cart and Shopify Admin.
 */
export const CUSTOM_TEXT_MAX = 255

/**
 * Shopify tags that opt a product into the free-text customization box.
 * Tag a product "customizable" (or any alias below) in Shopify Admin and
 * the field appears on the site — no deploy required.
 */
const CUSTOMIZABLE_TAGS = ['customizable', 'custom', 'made-to-order']

/**
 * True when the product carries a customization tag. Tag matching is
 * case- and whitespace-insensitive since Shopify preserves whatever the
 * admin typed.
 */
export function isCustomizable(product: any): boolean {
  const tags: unknown = product?.tags
  if (!Array.isArray(tags)) return false
  return tags.some((tag) =>
    CUSTOMIZABLE_TAGS.includes(String(tag).trim().toLowerCase())
  )
}

/** URL for a product's standalone page. Falls back to /shop when a product
 *  has no handle (only the hardcoded offline fallback data lacks one). */
export function productHref(product: { handle?: string | null }): string {
  return product.handle
    ? `/products/${encodeURIComponent(product.handle)}`
    : '/shop'
}
