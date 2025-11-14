import { NextRequest, NextResponse } from 'next/server';
import {
  findPlatformById,
  findPlatformsByUser,
  getPlatformCredentials,
} from '@/lib/db/platforms';
import {
  findProductBySku,
  findProductByPlatformMapping,
  findProductByBarcode,
  findProductsByUser,
  createProduct,
  updateProduct,
} from '@/lib/db/products';
import { WooCommerceIntegration } from '@/lib/integrations/woocommerce';
import { autoMatchProduct } from '@/lib/product-matching';
import type { PlatformMapping } from '@/types/database';

// Health check endpoint
export async function GET(request: NextRequest) {
  return NextResponse.json({
    success: true,
    message: 'WooCommerce webhook endpoint is active',
    timestamp: new Date().toISOString()
  });
}

export async function POST(request: NextRequest) {
  try {
    console.log('📥 WooCommerce webhook received - starting processing...');
    
    // Check content type to handle both JSON and form-encoded data
    const contentType = request.headers.get('content-type') || '';
    let body: any = {};
    let rawBody: string = '';

    if (contentType.includes('application/json')) {
      // Handle JSON payload
      rawBody = await request.text();
      try {
        body = JSON.parse(rawBody);
      } catch (parseError) {
        console.error('❌ Failed to parse JSON body:', parseError);
        // Try to parse as form data
        const params = new URLSearchParams(rawBody);
        body = Object.fromEntries(params);
      }
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      // Handle form-encoded payload
      rawBody = await request.text();
      const params = new URLSearchParams(rawBody);
      body = Object.fromEntries(params);
    } else {
      // Try to detect format
      rawBody = await request.text();
      try {
        body = JSON.parse(rawBody);
      } catch {
        // If JSON parsing fails, try form-encoded
        const params = new URLSearchParams(rawBody);
        body = Object.fromEntries(params);
      }
    }

    console.log(`📦 Webhook body received (${contentType}):`, JSON.stringify(body, null, 2));

    // WooCommerce webhooks can come in different formats:
    // 1. JSON with action/resource fields
    // 2. Form-encoded with webhook_id
    // 3. Direct product data
    
    let action = body.action || '';
    let resource = body.resource || '';
    let data = body.data || body;

    // If it's form-encoded, WooCommerce sends webhook_id and we need to fetch the actual data
    if (body.webhook_id && !data.id) {
      console.log(`ℹ️  Received webhook_id=${body.webhook_id}, but no product data. This might be a webhook test or delivery notification.`);
      // This is likely a webhook delivery notification, not actual product data
      return NextResponse.json({ 
        success: true, 
        message: 'Webhook delivery notification received',
        webhook_id: body.webhook_id 
      });
    }

    // If we have product data directly, use it
    if (data.id && data.name) {
      // This is product data
      resource = 'product';
      action = action || 'updated';
    }

    // If we have product data but no action/resource, infer it
    if ((!action || !resource) && data.id && data.name) {
      resource = 'product';
      action = 'updated';
      console.log(`ℹ️  Inferred webhook type: ${action} ${resource} from product data`);
    }

    // If still no action/resource and we have webhook_id, it's likely a test/delivery notification
    if ((!action || !resource) && body.webhook_id) {
      console.log(`ℹ️  Webhook delivery notification received (webhook_id: ${body.webhook_id})`);
      return NextResponse.json({ 
        success: true, 
        message: 'Webhook delivery notification received',
        webhook_id: body.webhook_id 
      });
    }

    if (!action || !resource) {
      console.warn('⚠️  Missing action or resource in webhook body');
      console.warn('⚠️  Body content:', JSON.stringify(body, null, 2));
      // Try to infer from the data structure
      if (data.id && data.name) {
        // Likely a product webhook
        await handleProductWebhook(data, 'default-user', 'updated');
      }
      return NextResponse.json({ success: true, message: 'Webhook received but could not determine type' });
    }

    console.log(`🔄 Processing WooCommerce webhook: ${action} ${resource}`);

    // Handle different webhook actions
    switch (resource) {
      case 'product':
      case 'products':
        await handleProductWebhook(data, 'default-user', action);
        break;

      case 'order':
      case 'orders':
        console.log(`📦 Order ${action}: ${data.id}`);
        // Handle order webhooks if needed
        break;

      default:
        console.log(`ℹ️  Unhandled resource: ${resource}`);
    }

    console.log('✅ WooCommerce webhook processed successfully');
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('❌ WooCommerce webhook error:', error);
    console.error('Error stack:', error.stack);
    
    // Return 200 to acknowledge receipt
    return NextResponse.json(
      { 
        success: false,
        error: error.message || 'Webhook processing failed',
        timestamp: new Date().toISOString()
      },
      { status: 200 }
    );
  }
}

async function handleProductWebhook(
  productData: any,
  userId: string,
  action: string = 'update'
) {
  try {
    // Find platform by checking all WooCommerce platforms
    // For now, we'll use the first connected WooCommerce platform
    // In production, you might want to include platform ID in webhook payload
    const platforms = await findPlatformsByUser(userId);
    const woocommercePlatform = platforms.find(
      (p: any) => p.platformType === 'woocommerce' && p.isConnected
    );

    if (!woocommercePlatform) {
      console.warn('⚠️  No connected WooCommerce platform found');
      return;
    }

    // Get the platform row for credentials
    const platformRow = await findPlatformById(woocommercePlatform.id, userId);
    if (!platformRow) {
      console.warn('⚠️  WooCommerce platform row not found');
      return;
    }

    const credentials = getPlatformCredentials(platformRow);
    const woocommerce = new WooCommerceIntegration(
      woocommercePlatform.siteUrl || platformRow.site_url || '',
      credentials.consumerKey || '',
      credentials.consumerSecret || ''
    );

    // Handle product update/create
    if (action === 'created' || action === 'updated') {
      const sku = productData.sku || `${productData.id}`;
      if (!sku || sku.trim() === '') {
        console.warn(`⚠️  Product ${productData.id} has no SKU, skipping`);
        return;
      }

      // Get stock quantity
      const stockQuantity = productData.stock_quantity || 0;

      // Try to find existing product
      let product = await findProductBySku(sku, userId);

      // If not found, try auto-matching
      if (!product) {
        const matchResult = await autoMatchProduct(userId, sku, productData.barcode);
        product = matchResult.product;
      }

      if (product) {
        // Update existing product
        const platformMappings = [...(product.platform_mappings || [])];
        
        // Find or create mapping
        let mappingIndex = platformMappings.findIndex(
          (m: PlatformMapping) => m.platformId === woocommercePlatform.id && 
                     m.externalId === productData.id?.toString() || productData.id
        );

        const mapping: PlatformMapping = {
          platformId: woocommercePlatform.id,
          platformType: 'woocommerce',
          externalId: productData.id.toString(),
          externalSku: sku,
          price: parseFloat(productData.price || productData.regular_price || '0') || 0,
          quantity: stockQuantity,
          lastSyncedAt: new Date().toISOString(),
        };

        if (mappingIndex >= 0) {
          platformMappings[mappingIndex] = mapping;
        } else {
          platformMappings.push(mapping);
        }

        // Update master quantity
        const totalQuantity = platformMappings.reduce(
          (sum: number, m: PlatformMapping) => sum + (m.quantity || 0),
          0
        );

        // Update master price
        let masterPrice = product.master_price;
        if (platformMappings.length > 0) {
          const prices = platformMappings
            .map((m: PlatformMapping) => m.price)
            .filter((p: number) => p > 0);
          if (prices.length > 0) {
            masterPrice = prices.reduce((sum: number, p: number) => sum + p, 0) / prices.length;
          }
        }

        await updateProduct(product.id, {
          productName: productData.name || product.product_name,
          description: productData.description || product.description,
          masterQuantity: totalQuantity,
          masterPrice: masterPrice,
          platformMappings: platformMappings,
        });

        console.log(`✅ Updated product: ${sku} (Qty: ${stockQuantity})`);
      } else {
        console.log(`ℹ️  Product ${sku} not found in local database, skipping webhook update`);
      }
    } else if (action === 'deleted') {
      // Handle product deletion
      const sku = productData.sku || `${productData.id}`;
      const product = await findProductBySku(sku, userId);

      if (product) {
        // Remove WooCommerce mapping
        const platformMappings = (product.platform_mappings || []).filter(
          (m: PlatformMapping) => !(m.platformId === woocommercePlatform.id && m.externalId === productData.id.toString())
        );

        // Recalculate master quantity
        const totalQuantity = platformMappings.reduce(
          (sum: number, m: PlatformMapping) => sum + (m.quantity || 0),
          0
        );

        await updateProduct(product.id, {
          platformMappings,
          masterQuantity: totalQuantity,
        });

        console.log(`✅ Removed WooCommerce mapping for product: ${sku}`);
      }
    }
  } catch (error: any) {
    console.error(`Error processing WooCommerce product webhook:`, error.message);
  }
}

