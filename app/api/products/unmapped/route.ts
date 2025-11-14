import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { countProducts, findProductById, findProductBySku, updateProduct } from '@/lib/db/products';

export async function GET(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Supabase not configured' },
        { status: 500 }
      );
    }

    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';
    const status = request.nextUrl.searchParams.get('status') || 'unmapped'; // unmapped, pending, or all

    // Build query
    let query = supabase!
      .from('products')
      .select('*')
      .eq('user_id', userId);

    if (status !== 'all') {
      query = query.eq('mapping_status', status);
    }

    const { data: productsData, error } = await query
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    // Get counts
    const totalUnmapped = await countProducts(userId, 'unmapped');
    const totalPending = await countProducts(userId, 'pending');
    const totalMapped = await countProducts(userId, 'mapped');

    return NextResponse.json({
      success: true,
      products: (productsData || []).map((p) => ({
        id: p.id,
        centralSku: p.central_sku,
        productName: p.product_name,
        barcode: p.barcode,
        mappingStatus: p.mapping_status,
        unmappedReason: p.unmapped_reason,
        masterQuantity: p.master_quantity,
        masterPrice: p.master_price,
        platformMappings: (p.platform_mappings || []).map((m: any) => ({
          platformType: m.platformType,
          externalSku: m.externalSku,
          quantity: m.quantity,
          price: m.price,
        })),
        createdAt: p.created_at,
      })),
      stats: {
        totalUnmapped,
        totalPending,
        totalMapped,
        total: totalUnmapped + totalPending + totalMapped,
      },
    });
  } catch (error: any) {
    console.error('List unmapped products error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to list unmapped products' },
      { status: 500 }
    );
  }
}

/**
 * Update product mapping status (mark as mapped or update SKU)
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { productId, userId = 'default-user', centralSku, barcode, mappingStatus } = body;

    if (!productId) {
      return NextResponse.json({ error: 'Product ID is required' }, { status: 400 });
    }

    const product = await findProductById(productId, userId);
    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const updateData: any = {};

    // Update SKU if provided
    if (centralSku && centralSku !== product.central_sku) {
      // Check if new SKU already exists
      const existing = await findProductBySku(centralSku, userId);
      if (existing && existing.id !== productId) {
        return NextResponse.json(
          { error: 'SKU already exists for another product' },
          { status: 400 }
        );
      }
      // Note: SKU update requires special handling - we'll need to handle this separately
      // For now, we'll skip SKU updates in this endpoint
      // SKU updates should be done through the main product update endpoint
    }

    // Update barcode if provided
    if (barcode !== undefined) {
      updateData.barcode = barcode || null;
    }

    // Update mapping status
    if (mappingStatus) {
      updateData.mappingStatus = mappingStatus;
      if (mappingStatus === 'mapped') {
        updateData.unmappedReason = null;
      }
    }

    const updatedProduct = await updateProduct(productId, updateData);

    return NextResponse.json({
      success: true,
      product: {
        id: updatedProduct.id,
        centralSku: updatedProduct.central_sku,
        barcode: updatedProduct.barcode,
        mappingStatus: updatedProduct.mapping_status,
      },
    });
  } catch (error: any) {
    console.error('Update product mapping error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update product mapping' },
      { status: 500 }
    );
  }
}



