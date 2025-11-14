import { NextRequest, NextResponse } from 'next/server';
import { findProductsByUser } from '@/lib/db/products';

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';
    const page = parseInt(request.nextUrl.searchParams.get('page') || '1');
    const limit = parseInt(request.nextUrl.searchParams.get('limit') || '50');

    const { products, total } = await findProductsByUser(userId, { page, limit });

    return NextResponse.json({
      success: true,
      products: products.map((p) => ({
        id: p.id,
        centralSku: p.centralSku,
        productName: p.productName,
        description: p.description,
        barcode: p.barcode,
        masterQuantity: p.masterQuantity,
        masterPrice: p.masterPrice,
        platformMappings: p.platformMappings.map((m) => ({
          platformId: m.platformId,
          platformType: m.platformType,
          externalId: m.externalId,
          externalSku: m.externalSku,
          price: m.price,
          quantity: m.quantity,
          lastSyncedAt: m.lastSyncedAt,
        })),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error('List products error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to list products' },
      { status: 500 }
    );
  }
}


