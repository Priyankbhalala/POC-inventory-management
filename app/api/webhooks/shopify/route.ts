import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  findPlatformByDomain,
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
import { ShopifyIntegration } from '@/lib/integrations/shopify';
import { autoMatchProduct } from '@/lib/product-matching';
import type { PlatformMapping } from '@/types/database';

const SHOPIFY_WEBHOOK_SECRET = process.env.SHOPIFY_WEBHOOK_SECRET || '';

function verifyWebhook(data: string, hmac: string): boolean {
  // If secret is not set, skip verification (with warning)
  if (!SHOPIFY_WEBHOOK_SECRET) {
    console.warn('⚠️  SHOPIFY_WEBHOOK_SECRET not set - skipping webhook signature verification');
    return true;
  }

  if (!hmac) {
    console.error('❌ HMAC signature missing from webhook headers');
    return false;
  }

  try {
    // Calculate HMAC using the webhook secret
    const hash = crypto
      .createHmac('sha256', SHOPIFY_WEBHOOK_SECRET)
      .update(data, 'utf8')
      .digest('base64');

    // Use timing-safe comparison to prevent timing attacks
    const isValid = crypto.timingSafeEqual(
      Buffer.from(hash),
      Buffer.from(hmac)
    );

    if (!isValid) {
      console.error('❌ Webhook signature verification failed');
      console.error('   Expected (first 20 chars):', hash.substring(0, 20));
      console.error('   Received (first 20 chars):', hmac.substring(0, 20));
      console.error('   Secret configured:', SHOPIFY_WEBHOOK_SECRET ? 'Yes' : 'No');
      console.error('   Secret length:', SHOPIFY_WEBHOOK_SECRET.length);
    }

    return isValid;
  } catch (error: any) {
    console.error('❌ Error during webhook signature verification:', error.message);
    return false;
  }
}

// Health check endpoint - helps verify the route is accessible
export async function GET(request: NextRequest) {
  return NextResponse.json({ 
    status: 'ok', 
    message: 'Webhook endpoint is accessible',
    timestamp: new Date().toISOString()
  });
}

export async function POST(request: NextRequest) {
  try {
    console.log('📥 Webhook received - starting processing...');
    
    const hmac = request.headers.get('x-shopify-hmac-sha256');
    const topic = request.headers.get('x-shopify-topic');
    const shop = request.headers.get('x-shopify-shop-domain');

    if (!hmac || !topic || !shop) {
      console.error('❌ Missing webhook headers:', { hmac: !!hmac, topic: !!topic, shop: !!shop });
      return NextResponse.json({ error: 'Missing webhook headers' }, { status: 400 });
    }

    // Read body as text (important: don't parse JSON before verification)
    const body = await request.text();
    console.log(`📦 Webhook body received (${body.length} bytes), topic: ${topic}, shop: ${shop}`);
    
    // Verify webhook signature
    if (!verifyWebhook(body, hmac)) {
      console.error('❌ Invalid webhook signature - rejecting webhook');
      console.error('💡 Tip: Check that SHOPIFY_WEBHOOK_SECRET in .env matches the webhook secret in Shopify Partners Dashboard');
      return NextResponse.json({ 
        error: 'Invalid webhook signature',
        message: 'Webhook signature verification failed. Please check SHOPIFY_WEBHOOK_SECRET matches Shopify webhook secret.'
      }, { status: 401 });
    }
    
    console.log('✅ Webhook signature verified successfully');

    const shopDomain = shop.replace(/\.myshopify\.com$/, '');
    const platform = await findPlatformByDomain('default-user', 'shopify', shopDomain);

    if (!platform || !platform.is_connected) {
      console.warn(`⚠️  Platform not found or not connected for shop: ${shopDomain}`);
      return NextResponse.json({ error: 'Platform not found' }, { status: 404 });
    }

    const data = JSON.parse(body);
    const credentials = getPlatformCredentials(platform);

    // Handle different webhook topics
    console.log(`Received webhook: ${topic} from ${shop}`);

    if (topic === 'products/update' || topic === 'products/create') {
      const shopifyProduct = data;
      const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);

      // Sync the updated product
      if (!shopifyProduct.variants || shopifyProduct.variants.length === 0) {
        console.warn(`Product ${shopifyProduct.id} has no variants`);
        return NextResponse.json({ success: true, message: 'Product has no variants' });
      }

      // Collect inventory_item_ids to fetch actual inventory levels
      const variantsWithInventoryItemId: Array<{ variant: any; inventory_item_id: string }> = [];
      for (const variant of shopifyProduct.variants) {
        if (variant.inventory_item_id) {
          variantsWithInventoryItemId.push({
            variant,
            inventory_item_id: variant.inventory_item_id.toString(),
          });
        }
      }

      // Fetch inventory levels from Shopify API if we have inventory_item_ids
      let inventoryMap = new Map<string, number>();
      if (variantsWithInventoryItemId.length > 0) {
        try {
          const inventoryItemIds = variantsWithInventoryItemId.map(v => v.inventory_item_id);
          const inventoryLevels = await shopify.getInventoryLevels(inventoryItemIds);
          
          // Sum inventory across all locations for each inventory_item_id
          const inventoryByItemId = new Map<string, number>();
          inventoryLevels.forEach((level) => {
            const itemId = level.inventory_item_id.toString();
            const current = inventoryByItemId.get(itemId) || 0;
            inventoryByItemId.set(itemId, current + level.available);
          });

          // Map variant IDs to inventory quantities
          variantsWithInventoryItemId.forEach(({ variant, inventory_item_id }) => {
            const quantity = inventoryByItemId.get(inventory_item_id) || 0;
            inventoryMap.set(variant.id.toString(), quantity);
          });
        } catch (error: any) {
          console.warn(`⚠️  Failed to fetch inventory levels, using variant.inventory_quantity: ${error.message}`);
          // Fall back to variant.inventory_quantity if available
        }
      }

      for (const variant of shopifyProduct.variants) {
        const sku = variant.sku || `${shopifyProduct.id}-${variant.id}`;
        if (!sku || sku.trim() === '') {
          console.warn(`Variant ${variant.id} has no SKU`);
          continue;
        }

        // Get inventory quantity - prefer fetched inventory, fall back to variant.inventory_quantity
        let inventoryQuantity: number = inventoryMap.get(variant.id.toString()) ?? variant.inventory_quantity ?? 0;

        // First, try to find by platform mapping (externalId + variantId) - most reliable
        // This ensures we update existing products even if SKU changed
        let product = await findProductByPlatformMapping(
          platform.user_id,
          platform.id,
          shopifyProduct.id.toString(),
          variant.id.toString()
        );

        // If not found by externalId, try by SKU
        if (!product && sku) {
          product = await findProductBySku(sku, platform.user_id);
        }

        // If still not found, try to auto-match by SKU/barcode
        if (!product) {
          const matchResult = await autoMatchProduct(platform.user_id, sku, variant.barcode);
          product = matchResult.product;
        }

        if (product) {
          // Update existing product
          const platformMappings = [...(product.platform_mappings || [])];
          
          // First try to find mapping by externalId + variantId (most reliable)
          let mappingIndex = platformMappings.findIndex(
            (m: PlatformMapping) => m.platformId === platform.id && 
                   m.externalId === shopifyProduct.id.toString() &&
                   m.variantId === variant.id.toString()
          );

          // If not found, try by externalSku (for backward compatibility)
          if (mappingIndex < 0) {
            mappingIndex = platformMappings.findIndex(
              (m: PlatformMapping) => m.platformId === platform.id && m.externalSku === sku
            );
          }

          const mapping: PlatformMapping = {
            platformId: platform.id,
            platformType: 'shopify',
            externalId: shopifyProduct.id.toString(),
            externalSku: sku,
            variantId: variant.id.toString(),
            price: parseFloat(variant.price) || 0,
            quantity: inventoryQuantity,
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

          // Update master price (use the price from this platform if it's the master source)
          let masterPrice = product.master_price;
          if (product.sync_rules.masterSource === 'shopify') {
            masterPrice = parseFloat(variant.price) || masterPrice;
          } else {
            // Calculate average if not master source
            const prices = platformMappings.map((m: PlatformMapping) => m.price).filter((p: number) => p > 0);
            if (prices.length > 0) {
              masterPrice = prices.reduce((sum: number, p: number) => sum + p, 0) / prices.length;
            }
          }

          await updateProduct(product.id, {
            productName: shopifyProduct.title,
            description: shopifyProduct.body_html || product.description,
            barcode: variant.barcode || product.barcode,
            platformMappings,
            masterQuantity: totalQuantity,
            masterPrice,
          });
          
          console.log(`✅ Webhook: Updated product: ${sku} - ${shopifyProduct.title} (Qty: ${inventoryQuantity}, Price: ${variant.price})`);
        } else {
          // Create new product (even with 0 inventory - we still want to track it)
          await createProduct(platform.user_id, {
            centralSku: sku,
            productName: shopifyProduct.title,
            description: shopifyProduct.body_html,
            barcode: variant.barcode,
            masterQuantity: inventoryQuantity,
            masterPrice: parseFloat(variant.price) || 0,
            platformMappings: [{
              platformId: platform.id,
              platformType: 'shopify',
              externalId: shopifyProduct.id.toString(),
              externalSku: sku,
              variantId: variant.id.toString(),
              price: parseFloat(variant.price) || 0,
              quantity: inventoryQuantity,
              lastSyncedAt: new Date().toISOString(),
            }],
          });
          console.log(`✅ Webhook: Created new product: ${sku} - ${shopifyProduct.title} (Qty: ${inventoryQuantity})`);
        }
      }
    } else if (topic === 'products/delete') {
      // Handle product deletion
      const shopifyProduct = data;
      console.log(`🗑️  Product deleted on Shopify: ${shopifyProduct.id}`);
      
      // Find and remove platform mappings for this product
      // Note: We don't delete the product itself, just remove the Shopify mapping
      // This allows the product to exist if it's mapped to other platforms
      try {
        // Get all products for this user to find ones with this externalId
        // A Shopify product can have multiple variants mapped to different products
        const { products } = await findProductsByUser(platform.user_id, { limit: 1000 });
        
        // Find all products that have mappings for this Shopify product
        const affectedProducts = products.filter((p: any) => {
          return p.platformMappings.some((m: PlatformMapping) => 
            m.platformId === platform.id && m.externalId === shopifyProduct.id.toString()
          );
        });
        
        // Remove mappings from all affected products
        for (const product of affectedProducts) {
          const platformMappings = (product.platformMappings || []).filter(
            (m: PlatformMapping) => !(m.platformId === platform.id && m.externalId === shopifyProduct.id.toString())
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
          
          console.log(`✅ Webhook: Removed Shopify mapping for product: ${product.centralSku}`);
        }
        
        if (affectedProducts.length === 0) {
          console.log(`ℹ️  No products found with Shopify mapping for deleted product: ${shopifyProduct.id}`);
        }
      } catch (error: any) {
        console.error(`Error handling product deletion: ${error.message}`);
      }
    } else if (topic === 'inventory_levels/update') {
      // Handle inventory level updates
      const inventoryLevel = data;
      const inventoryItemId = inventoryLevel.inventory_item_id?.toString();
      const locationId = inventoryLevel.location_id?.toString();
      
      if (!inventoryItemId) {
        console.warn('Inventory level update missing inventory_item_id');
        return NextResponse.json({ success: true, message: 'Missing inventory_item_id' });
      }

      const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);
      
      try {
        // Get inventory levels to find the available quantity (sum across all locations)
        const inventoryLevels = await shopify.getInventoryLevels([inventoryItemId]);
        const totalAvailable = inventoryLevels.reduce((sum, level) => sum + level.available, 0);

        // Find the variant by fetching products from Shopify that have this inventory_item_id
        // This is necessary because we need to map inventory_item_id to variant_id/SKU
        const shopifyProducts = await shopify.getAllProducts();
        
        let updated = false;
        for (const shopifyProduct of shopifyProducts) {
          if (!shopifyProduct.variants) continue;
          
          const variant = shopifyProduct.variants.find(
            (v: any) => v.inventory_item_id?.toString() === inventoryItemId
          );
          
          if (variant) {
            const sku = variant.sku || `${shopifyProduct.id}-${variant.id}`;
            
            // Find the product in our database
            const product = await findProductBySku(sku, platform.user_id);
            
            if (product) {
              const platformMappings = [...(product.platform_mappings || [])];
              const mappingIndex = platformMappings.findIndex(
                (m: PlatformMapping) => m.platformId === platform.id && m.externalSku === sku
              );
              
              if (mappingIndex >= 0) {
                platformMappings[mappingIndex].quantity = totalAvailable;
                platformMappings[mappingIndex].lastSyncedAt = new Date().toISOString();
                
                // Update master quantity
                const totalQuantity = platformMappings.reduce(
                  (sum: number, m: PlatformMapping) => sum + (m.quantity || 0),
                  0
                );
                
                await updateProduct(product.id, {
                  platformMappings,
                  masterQuantity: totalQuantity,
                });
                
                console.log(`✅ Webhook: Updated inventory for product: ${product.central_sku} (Qty: ${totalAvailable})`);
                updated = true;
                break;
              }
            }
          }
        }

        if (!updated) {
          console.log(`ℹ️  Inventory level updated for inventory_item_id ${inventoryItemId}, but no matching product variant found in database`);
        }
      } catch (error: any) {
        console.error(`Error processing inventory_levels/update webhook: ${error.message}`);
      }
    } else if (topic === 'orders/create' || topic === 'orders/updated') {
      // Handle order events
      const order = data;
      console.log(`Order ${topic}: ${order.id}`);
      // Process order if needed
    }

    console.log('✅ Webhook processed successfully');
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('❌ Webhook error:', error);
    console.error('Error stack:', error.stack);
    
    // Return 200 to prevent Shopify from retrying immediately
    // Log the error for investigation
    return NextResponse.json(
      { 
        success: false,
        error: error.message || 'Webhook processing failed',
        timestamp: new Date().toISOString()
      },
      { status: 200 } // Return 200 to acknowledge receipt, even on error
    );
  }
}

