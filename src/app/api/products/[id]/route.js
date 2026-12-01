import { NextResponse } from 'next/server';
import { getProductByHandle, getProductById } from '@/lib/shopify-server';

// Refetch this product from Shopify at most once per 60 seconds.
export const revalidate = 60;

// Fetch a single product by handle (slug) OR Shopify global ID. The query
// and normalization live in lib/shopify-server so this route and the
// /products/[handle] page can't drift apart.
export async function GET(request, { params }) {
  try {
    const { id } = await params;

    // If the param looks like a Shopify global ID, query by ID; otherwise
    // treat it as a handle/slug.
    const isGlobalId =
      typeof id === 'string' && id.startsWith('gid://shopify/Product/');
    const product = isGlobalId
      ? await getProductById(id)
      : await getProductByHandle(id);

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error('Error fetching product:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product' },
      { status: 500 }
    );
  }
}
