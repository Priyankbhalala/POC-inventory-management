import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { findPlatformsByUser, countPlatforms } from '@/lib/db/platforms';
import { countProducts } from '@/lib/db/products';

export async function GET(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Supabase not configured',
          details: 'Please configure Supabase environment variables'
        },
        { status: 500 }
      );
    }

    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';

    // Get product count
    const productCount = await countProducts(userId);
    
    // Get platform count
    const platformCount = await countPlatforms(userId);
    
    // Get sample products
    const { data: sampleProductsData } = await supabase!
      .from('products')
      .select('central_sku, product_name, master_quantity')
      .eq('user_id', userId)
      .limit(5);
    
    // Get platforms
    const platforms = await findPlatformsByUser(userId);

    return NextResponse.json({
      success: true,
      debug: {
        userId,
        productCount: productCount || 0,
        platformCount: platformCount || 0,
        sampleProducts: (sampleProductsData || []).map(p => ({
          sku: p.central_sku,
          name: p.product_name,
          quantity: p.master_quantity,
        })),
        platforms: platforms.map(p => ({
          type: p.platformType,
          name: p.platformName,
          connected: p.isConnected,
          lastSync: p.lastSyncAt,
        })),
      },
      message: productCount === 0 
        ? 'No products found. Make sure you have synced your platforms.'
        : `Found ${productCount} products`,
    });
  } catch (error: any) {
    console.error('Debug error:', error);
    return NextResponse.json(
      { 
        success: false,
        error: error.message || 'Debug failed',
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}



