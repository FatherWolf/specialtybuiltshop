import { cache } from 'react'
import type { Product } from './product'

/**
 * Server-side Shopify Storefront helpers.
 *
 * Used by server components (the /products/[handle] page) and API routes.
 * Server components can't fetch our own /api routes at build time — the
 * Next server isn't running during `next build` — so they call Shopify
 * directly through here instead.
 */

const SHOPIFY_STORE_DOMAIN = process.env.NEXT_PUBLIC_SHOPIFY_DOMAIN
const SHOPIFY_STOREFRONT_ACCESS_TOKEN =
  process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN

/** How long (seconds) a fetched product stays fresh. Matches the products
 *  list API so price/stock edits in Shopify Admin show up within a minute. */
export const PRODUCT_REVALIDATE_SECONDS = 60

const PRODUCT_FIELDS = `
  id
  title
  handle
  descriptionHtml
  productType
  tags
  images(first: 20) {
    edges {
      node { id url altText }
    }
  }
  variants(first: 100) {
    edges {
      node {
        id
        title
        price { amount currencyCode }
        availableForSale
      }
    }
  }
  priceRange {
    minVariantPrice { amount currencyCode }
    maxVariantPrice { amount currencyCode }
  }
`

const PRODUCT_BY_HANDLE_QUERY = `
  query GetProductByHandle($handle: String!) {
    product(handle: $handle) { ${PRODUCT_FIELDS} }
  }
`

const PRODUCT_BY_ID_QUERY = `
  query GetProductById($id: ID!) {
    product(id: $id) { ${PRODUCT_FIELDS} }
  }
`

// 250 is the Storefront API's max page size — far beyond the current
// catalog. Products past the first page still work: the page route allows
// dynamic params, so they render on first request instead of at build.
const ALL_HANDLES_QUERY = `
  query GetAllProductHandles {
    products(first: 250) {
      edges { node { handle } }
    }
  }
`

/* eslint-disable @typescript-eslint/no-explicit-any */
export function normalizeProduct(node: any): Product | null {
  if (!node) return null
  return {
    id: node.id,
    title: node.title,
    handle: node.handle,
    body_html: node.descriptionHtml || '',
    description: (node.descriptionHtml || '').replace(/<[^>]*>/g, ''),
    product_type: node.productType || '',
    tags: node.tags || [],
    images: node.images.edges.map((edge: any) => ({
      id: edge.node.id,
      src: edge.node.url,
      alt: edge.node.altText || node.title,
    })),
    variants: node.variants.edges.map((edge: any) => ({
      id: edge.node.id,
      title: edge.node.title,
      price: edge.node.price.amount,
      currency: edge.node.price.currencyCode,
      available: edge.node.availableForSale,
    })),
    priceRange: node.priceRange,
  }
}

async function storefrontFetch(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<any> {
  if (!SHOPIFY_STORE_DOMAIN || !SHOPIFY_STOREFRONT_ACCESS_TOKEN) {
    throw new Error('Missing Shopify configuration')
  }

  const response = await fetch(
    `https://${SHOPIFY_STORE_DOMAIN}/api/2024-01/graphql.json`,
    {
      method: 'POST',
      headers: {
        'X-Shopify-Storefront-Access-Token': SHOPIFY_STOREFRONT_ACCESS_TOKEN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      next: { revalidate: PRODUCT_REVALIDATE_SECONDS },
    }
  )

  if (!response.ok) {
    throw new Error(`Shopify API error: ${response.status}`)
  }

  const data = await response.json()
  if (data.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(data.errors)}`)
  }
  return data.data
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Fetch one product by its handle (URL slug). Returns null when no product
 * has that handle; throws on network/config failure so ISR keeps serving
 * the last good page instead of caching an error as "not found".
 *
 * Wrapped in React cache() so generateMetadata and the page body share one
 * Shopify call per request — Storefront queries are POSTs, which Next's
 * automatic fetch dedupe does not cover.
 */
export const getProductByHandle = cache(
  async (handle: string): Promise<Product | null> => {
    const data = await storefrontFetch(PRODUCT_BY_HANDLE_QUERY, { handle })
    return normalizeProduct(data?.product)
  }
)

/** Fetch one product by Shopify global ID (gid://shopify/Product/...). */
export async function getProductById(id: string): Promise<Product | null> {
  const data = await storefrontFetch(PRODUCT_BY_ID_QUERY, { id })
  return normalizeProduct(data?.product)
}

/**
 * Every product handle, for prebuilding product pages at deploy time.
 *
 * Never throws: if Shopify is unreachable or credentials are absent during
 * the build, we prebuild nothing and every product page renders on its
 * first request instead. A Shopify hiccup should never fail a deploy.
 */
export async function getAllProductHandles(): Promise<string[]> {
  try {
    const data = await storefrontFetch(ALL_HANDLES_QUERY)
    return (data?.products?.edges ?? [])
      .map((edge: { node: { handle: string } }) => edge.node.handle)
      .filter(Boolean)
  } catch (error) {
    console.warn(
      '[products] Could not list product handles; product pages will render on demand.',
      error instanceof Error ? error.message : error
    )
    return []
  }
}
