import { NextRequest, NextResponse } from 'next/server';
import { findPlatformById, getPlatformCredentials } from '@/lib/db/platforms';
import { ShopifyIntegration } from '@/lib/integrations/shopify';
import { WooCommerceIntegration } from '@/lib/integrations/woocommerce';
import { eBayIntegration } from '@/lib/integrations/ebay';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platformId, userId = 'default-user' } = body;

    if (!platformId) {
      return NextResponse.json({ error: 'Platform ID is required' }, { status: 400 });
    }

    const platform = await findPlatformById(platformId, userId);
    if (!platform || !platform.is_connected) {
      return NextResponse.json({ error: 'Platform not found or not connected' }, { status: 404 });
    }

    try {
      const credentials = getPlatformCredentials(platform);

      switch (platform.platform_type) {
        case 'shopify': {
          const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);
          // Test by fetching first page of products
          const result = await shopify.getProducts(1);
          return NextResponse.json({
            success: true,
            message: `Connection successful! Found ${result.products.length} product(s) on first page.`,
            productCount: result.products.length,
          });
        }

        case 'woocommerce': {
          const wc = new WooCommerceIntegration(
            platform.site_url!,
            credentials.consumerKey,
            credentials.consumerSecret
          );
          // Test by fetching first page
          const products = await wc.getProducts(1, 1);
          return NextResponse.json({
            success: true,
            message: `Connection successful! Found ${products.length} product(s) on first page.`,
            productCount: products.length,
          });
        }

        case 'ebay': {
          const ebay = new eBayIntegration(credentials.accessToken, credentials.environment);
          // Test by fetching first page
          const items = await ebay.getInventoryItems(1, 0);
          return NextResponse.json({
            success: true,
            message: `Connection successful! Found ${items.length} item(s) on first page.`,
            productCount: items.length,
          });
        }

        default:
          return NextResponse.json({ error: 'Unknown platform type' }, { status: 400 });
      }
    } catch (error: any) {
      console.error('Connection test error:', error);
      return NextResponse.json({
        success: false,
        error: error.message || 'Connection test failed',
        details: error.response?.data || error.stack,
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error('Test connection error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to test connection' },
      { status: 500 }
    );
  }
}



