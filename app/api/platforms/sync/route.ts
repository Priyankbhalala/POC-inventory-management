import { NextRequest, NextResponse } from 'next/server';
import {
  findPlatformById,
  updatePlatform,
  getPlatformCredentials,
} from '@/lib/db/platforms';
import {
  findProductBySku,
  findProductByBarcode,
  findProductByPlatformMapping,
  createProduct,
  updateProduct,
  upsertProduct,
  countProducts,
} from '@/lib/db/products';
import {
  createSyncLog,
  updateSyncLog,
} from '@/lib/db/sync-logs';
import { ShopifyIntegration } from '@/lib/integrations/shopify';
import { WooCommerceIntegration } from '@/lib/integrations/woocommerce';
import { eBayIntegration } from '@/lib/integrations/ebay';
import { autoMatchProduct, determineMappingStatus } from '@/lib/product-matching';
import type { PlatformMapping } from '@/types/database';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platformId, userId = 'default-user', syncType = 'full' } = body;

    console.log('🔄 Sync request received:', { platformId, userId, syncType });

    if (!platformId) {
      console.error('❌ Platform ID is missing');
      return NextResponse.json({ 
        error: 'Platform ID is required',
        details: 'Please provide a valid platformId in the request body'
      }, { status: 400 });
    }

    // Find the platform
    let platform;
    try {
      platform = await findPlatformById(platformId, userId);
      
      if (!platform) {
        console.warn(`⚠️  Platform not found with id: ${platformId}, userId: ${userId}`);
        return NextResponse.json({ 
          error: 'Platform not found',
          details: `No platform found with ID: ${platformId} for user: ${userId}`
        }, { status: 404 });
      }
    } catch (dbError: any) {
      console.error('❌ Database error finding platform:', dbError);
      console.error('Error stack:', dbError.stack);
      return NextResponse.json({ 
        error: 'Database error',
        details: dbError.message || 'Failed to query platform from database',
        ...(process.env.NODE_ENV === 'development' && { stack: dbError.stack })
      }, { status: 500 });
    }

    if (!platform.is_connected) {
      console.error(`❌ Platform ${platformId} is not connected`);
      return NextResponse.json({ 
        error: 'Platform not connected',
        details: `Platform ${platform.platform_name} (${platform.platform_type}) is not connected. Please connect the platform first.`
      }, { status: 404 });
    }

    console.log(`✅ Platform found: ${platform.platform_name} (${platform.platform_type}), ID: ${platform.id}`);

    // Update sync status
    platform = await updatePlatform(platform.id, {
      syncStatus: 'syncing',
      syncError: undefined,
    });

    // Create sync log
    const syncLog = await createSyncLog(userId, {
      platformId: platform.id,
      platformType: platform.platform_type,
      syncType,
      status: 'success',
      startedAt: new Date(),
    });

    let itemsCreated = 0;
    let itemsUpdated = 0;
    let itemsFailed = 0;
    let itemsSkipped = 0; // Items skipped due to no inventory
    
    // Inventory tracking variables (for Shopify)
    let variantsWithInventoryFromAPI = 0;
    let variantsWithInventoryFromProduct = 0;
    let variantsWithNoInventory = 0;

    try {
      const credentials = getPlatformCredentials(platform);

      switch (platform.platform_type) {
        case 'shopify': {
          const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);
          console.log(`Starting Shopify sync for ${platform.shop_domain}`);
          
          // Fetch locations for inventory location mapping
          let locations: Array<{ id: string; name: string }> = [];
          try {
            const shopifyLocations = await shopify.getLocations();
            locations = shopifyLocations.filter(loc => loc.active).map(loc => ({ id: loc.id, name: loc.name }));
            console.log(`✅ Fetched ${locations.length} active locations from Shopify`);
          } catch (error: any) {
            // Check if it's a permission error
            if (error.message?.includes('read_locations') || error.message?.includes('403')) {
              console.warn(
                `⚠️  Cannot fetch locations: Missing 'read_locations' permission. ` +
                `Sync will continue using inventory levels API. ` +
                `To fix: Reconnect your Shopify store with 'read_locations' scope enabled.`
              );
            } else {
              console.warn(`Could not fetch locations:`, error.message);
            }
          }

          const products = await shopify.getAllProducts();
          console.log(`Fetched ${products.length} products from Shopify`);

          if (products.length === 0) {
            console.warn('No products found in Shopify store');
          }

          // Collect all variants with their inventory_item_ids to fetch inventory levels in batch
          const variantToProductMap = new Map<string, { product: any; variant: any; sku: string }>();
          const variantInventoryItemMap = new Map<string, { inventory_item_id?: string }>();

          for (const shopifyProduct of products) {
            if (!shopifyProduct.variants || shopifyProduct.variants.length === 0) {
              console.warn(`Product ${shopifyProduct.id} (${shopifyProduct.title}) has no variants, skipping`);
              continue;
            }

            for (const variant of shopifyProduct.variants) {
              const sku = variant.sku || `${shopifyProduct.id}-${variant.id}`;
              if (!sku || sku.trim() === '') {
                console.warn(`Skipping variant ${variant.id} - no SKU`);
                continue;
              }

              const variantId = variant.id.toString();
              variantToProductMap.set(variantId, {
                product: shopifyProduct,
                variant: variant,
                sku: sku,
              });

              // Store inventory_item_id if available
              variantInventoryItemMap.set(variantId, {
                inventory_item_id: variant.inventory_item_id?.toString(),
              });
            }
          }

          // Fetch inventory levels for all variants
          console.log(`🔄 Fetching inventory levels for ${variantInventoryItemMap.size} variants...`);
          const inventoryMap = await shopify.getInventoryLevelsForVariants(variantInventoryItemMap);
          console.log(`✅ Fetched inventory for ${inventoryMap.size} variants from Inventory API`);

          // Reset inventory tracking for this sync
          variantsWithInventoryFromAPI = 0;
          variantsWithInventoryFromProduct = 0;
          variantsWithNoInventory = 0;
          
          // Process each variant with inventory data
          for (const [variantId, variantData] of variantToProductMap.entries()) {
            let sku = '';
            try {
              const { product: shopifyProduct, variant, sku: variantSku } = variantData;
              sku = variantSku;
              
              // Get inventory quantity from inventory map (Inventory API), fallback to variant.inventory_quantity (Products API)
              const inventoryFromAPI = inventoryMap.get(variantId);
              const inventoryFromProduct = variant.inventory_quantity ?? 0;
              const inventoryQuantity = inventoryFromAPI !== undefined ? inventoryFromAPI : inventoryFromProduct;
              
              // Track inventory source
              if (inventoryFromAPI !== undefined) {
                if (inventoryFromAPI > 0) variantsWithInventoryFromAPI++;
                else variantsWithNoInventory++;
              } else {
                if (inventoryFromProduct > 0) variantsWithInventoryFromProduct++;
                else variantsWithNoInventory++;
              }

              console.log(`📦 Product ${sku}: Inventory API=${inventoryFromAPI ?? 'N/A'}, Product API=${inventoryFromProduct}, Final=${inventoryQuantity}`);

              // Store products even with zero inventory - don't skip them
              // This ensures all products are stored in the database
              if (inventoryQuantity === 0 || inventoryQuantity === null || inventoryQuantity === undefined) {
                console.log(`⚠️  Product ${sku} has zero inventory (Qty: ${inventoryQuantity}), but storing anyway`);
              }

              // Phase 2: Auto-match by SKU and/or barcode
              const matchResult = await autoMatchProduct(
                userId,
                sku,
                variant.barcode
              );

              let product = matchResult.product;
              const hasSku = !!sku && sku.trim() !== '';
              const hasBarcode = !!variant.barcode && variant.barcode.trim() !== '';

              // IMPORTANT: Also check if product already exists with this platform mapping
              // This prevents duplicates when SKU changes but it's the same Shopify product
              if (!product) {
                const existingProductByMapping = await findProductByPlatformMapping(
                  userId,
                  platform.id,
                  shopifyProduct.id.toString(),
                  variant.id.toString()
                );
                
                if (existingProductByMapping) {
                  product = existingProductByMapping;
                  console.log(`🔄 Found existing product by platform mapping (externalId: ${shopifyProduct.id}, variantId: ${variant.id})`);
                }
              }

              // Determine mapping status
              const mappingStatus = determineMappingStatus(matchResult, hasSku, hasBarcode);

              if (!product) {
                // No match found - create new product (unmapped if no SKU/barcode)
                try {
                  // Use SKU as centralSku, or generate one if no SKU
                  const centralSku = sku || `UNMAPPED-${shopifyProduct.id}-${variant.id}`;
                  
                  product = await createProduct(userId, {
                    centralSku,
                    productName: shopifyProduct.title,
                    description: shopifyProduct.body_html,
                    barcode: variant.barcode,
                    mappingStatus: mappingStatus.status,
                    unmappedReason: mappingStatus.reason,
                    masterQuantity: inventoryQuantity,
                    masterPrice: parseFloat(variant.price) || 0,
                  });
                  itemsCreated++;
                  console.log(`✅ Created product: ${sku} (Qty: ${inventoryQuantity}, Status: ${mappingStatus.status})`);
                } catch (saveError: any) {
                  // If unique constraint error, try to find and update
                  if (saveError.code === '23505' || saveError.message?.includes('duplicate') || saveError.message?.includes('unique')) {
                    console.log(`Product ${sku} already exists, updating...`);
                    product = await findProductBySku(sku, userId);
                    if (product) {
                      itemsUpdated++;
                    } else {
                      throw saveError;
                    }
                  } else {
                    throw saveError;
                  }
                }
              } else {
                // Match found - update existing product
                itemsUpdated++;
                console.log(`🔄 Updating product: ${sku} (Matched by ${matchResult.matchType})`);
                
                // Prepare update data
                const updateData: any = {};
                
                // Update mapping status to mapped if it was unmapped
                if (product.mapping_status === 'unmapped' || product.mapping_status === 'pending') {
                  updateData.mappingStatus = 'mapped';
                  updateData.unmappedReason = undefined;
                }
                
                // Update product details (name, description, barcode)
                if (shopifyProduct.title) {
                  updateData.productName = shopifyProduct.title;
                }
                if (shopifyProduct.body_html !== undefined) {
                  updateData.description = shopifyProduct.body_html || product.description;
                }
                if (variant.barcode) {
                  updateData.barcode = variant.barcode;
                }
                
                if (Object.keys(updateData).length > 0) {
                  product = await updateProduct(product.id, updateData);
                }
              }

              // Ensure product exists before proceeding
              if (!product) {
                itemsFailed++;
                console.error(`❌ Product is null after creation/update for ${sku}`);
                continue;
              }

              // Get location info (use first location if multiple)
              const locationId = locations.length > 0 ? locations[0].id : undefined;
              const locationName = locations.length > 0 ? locations[0].name : undefined;

              // Update or add platform mapping
              const platformMappings = [...(product.platform_mappings || [])];
              
              // First try to find by externalId + variantId (most reliable)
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
                locationId,
                locationName,
                lastSyncedAt: new Date().toISOString(),
              };

              if (mappingIndex >= 0) {
                platformMappings[mappingIndex] = mapping;
              } else {
                platformMappings.push(mapping);
              }

              // Update master quantities from all platform mappings
              const totalQuantity = platformMappings.reduce(
                (sum: number, m: PlatformMapping) => sum + (m.quantity || 0),
                0
              );

              // Store products even with zero inventory - this ensures all products are in the database
              // Only log a warning if inventory is zero, but still save the product
              if (totalQuantity === 0) {
                console.log(`⚠️  Product ${sku} has total inventory of 0, but storing anyway for record keeping`);
              }

              // Update master price (average of all platforms)
              let masterPrice = product.master_price;
              if (platformMappings.length > 0) {
                const prices = platformMappings.map((m: PlatformMapping) => m.price).filter((p: number) => p > 0);
                if (prices.length > 0) {
                  masterPrice = prices.reduce((sum: number, p: number) => sum + p, 0) / prices.length;
                }
              }

              // Update product with new mappings and calculated values
              product = await updateProduct(product.id, {
                platformMappings,
                masterQuantity: totalQuantity,
                masterPrice,
              });
              
              console.log(`✅ Saved product: ${sku} (Master Qty: ${totalQuantity}, Platform Qty: ${inventoryQuantity}, Status: ${product.mapping_status})`);
            } catch (error: any) {
              itemsFailed++;
              console.error(`❌ Error syncing product variant ${variantId} (SKU: ${sku}):`, error.message || error);
              // Log more details in development
              if (process.env.NODE_ENV === 'development') {
                console.error('Full error:', error);
              }
            }
          }

          // Log inventory summary
          console.log(`📊 Inventory Summary: ${variantsWithInventoryFromAPI} variants with inventory from API, ${variantsWithInventoryFromProduct} from Products API, ${variantsWithNoInventory} with zero inventory`);
          console.log(`✅ Shopify sync completed: ${itemsCreated} created, ${itemsUpdated} updated, ${itemsFailed} failed, ${itemsSkipped} skipped`);

          // Verify products were saved
          const savedCount = await countProducts(userId);
          const unmappedCount = await countProducts(userId, 'unmapped');
          console.log(`📊 Total products in database: ${savedCount} (${unmappedCount} unmapped)`);

          break;
        }

        case 'woocommerce': {
          const wc = new WooCommerceIntegration(
            platform.site_url!,
            credentials.consumerKey,
            credentials.consumerSecret
          );
          const products = await wc.getAllProducts();

          for (const wcProduct of products) {
            try {
              const sku = wcProduct.sku || `wc-${wcProduct.id}`;
              const stockQuantity = wcProduct.stock_quantity || 0;

              // Skip products with no inventory
              if (!stockQuantity || stockQuantity === 0) {
                itemsSkipped++;
                console.log(`⏭️  Skipping WooCommerce product ${sku} - no inventory (Qty: ${stockQuantity})`);
                continue;
              }

              let product = await findProductBySku(sku, userId);

              const platformMappings = product ? [...product.platform_mappings] : [];
              const mappingIndex = platformMappings.findIndex(
                (m: PlatformMapping) => m.platformId === platform.id
              );

              const mapping: PlatformMapping = {
                platformId: platform.id,
                platformType: 'woocommerce',
                externalId: wcProduct.id.toString(),
                externalSku: sku,
                price: parseFloat(wcProduct.price) || 0,
                quantity: wcProduct.stock_quantity || 0,
                lastSyncedAt: new Date().toISOString(),
              };

              if (mappingIndex >= 0) {
                platformMappings[mappingIndex] = mapping;
              } else {
                platformMappings.push(mapping);
              }

              const totalQuantity = platformMappings.reduce(
                (sum: number, m: PlatformMapping) => sum + m.quantity,
                0
              );

              // Skip saving if total inventory is 0
              if (totalQuantity === 0) {
                itemsSkipped++;
                console.log(`⏭️  Skipping WooCommerce product ${sku} - total inventory is 0`);
                continue;
              }

              if (!product) {
                await createProduct(userId, {
                  centralSku: sku,
                  productName: wcProduct.name,
                  description: wcProduct.description,
                  masterQuantity: totalQuantity,
                  masterPrice: parseFloat(wcProduct.price) || 0,
                  platformMappings,
                });
                itemsCreated++;
              } else {
                await updateProduct(product.id, {
                  platformMappings,
                  masterQuantity: totalQuantity,
                });
                itemsUpdated++;
              }
            } catch (error) {
              itemsFailed++;
              console.error('Error syncing WooCommerce product:', error);
            }
          }
          break;
        }

        case 'ebay': {
          const ebay = new eBayIntegration(credentials.accessToken, credentials.environment);
          const items = await ebay.getAllInventoryItems();

          for (const ebayItem of items) {
            try {
              const sku = ebayItem.sku;
              const itemQuantity = ebayItem.quantity || 0;

              // Skip items with no inventory
              if (!itemQuantity || itemQuantity === 0) {
                itemsSkipped++;
                console.log(`⏭️  Skipping eBay item ${sku} - no inventory (Qty: ${itemQuantity})`);
                continue;
              }

              let product = await findProductBySku(sku, userId);

              const platformMappings = product ? [...product.platform_mappings] : [];
              const mappingIndex = platformMappings.findIndex(
                (m: PlatformMapping) => m.platformId === platform.id
              );

              const mapping: PlatformMapping = {
                platformId: platform.id,
                platformType: 'ebay',
                externalId: ebayItem.itemId || sku,
                externalSku: sku,
                price: parseFloat(ebayItem.price.value) || 0,
                quantity: ebayItem.quantity,
                lastSyncedAt: new Date().toISOString(),
              };

              if (mappingIndex >= 0) {
                platformMappings[mappingIndex] = mapping;
              } else {
                platformMappings.push(mapping);
              }

              const totalQuantity = platformMappings.reduce(
                (sum: number, m: PlatformMapping) => sum + m.quantity,
                0
              );

              // Skip saving if total inventory is 0
              if (totalQuantity === 0) {
                itemsSkipped++;
                console.log(`⏭️  Skipping eBay item ${sku} - total inventory is 0`);
                continue;
              }

              if (!product) {
                await createProduct(userId, {
                  centralSku: sku,
                  productName: ebayItem.title,
                  masterQuantity: totalQuantity,
                  masterPrice: parseFloat(ebayItem.price.value) || 0,
                  platformMappings,
                });
                itemsCreated++;
              } else {
                await updateProduct(product.id, {
                  platformMappings,
                  masterQuantity: totalQuantity,
                });
                itemsUpdated++;
              }
            } catch (error) {
              itemsFailed++;
              console.error('Error syncing eBay item:', error);
            }
          }
          break;
        }
      }

      const completedAt = new Date();
      const startedAt = new Date(syncLog.started_at);
      const duration = completedAt.getTime() - startedAt.getTime();

      await updateSyncLog(syncLog.id, {
        status: itemsFailed > 0 ? 'partial' : 'success',
        itemsProcessed: itemsCreated + itemsUpdated + itemsFailed + itemsSkipped,
        itemsCreated,
        itemsUpdated,
        itemsFailed,
        completedAt,
        duration,
        metadata: {
          itemsSkipped,
          skipReason: itemsSkipped > 0 ? 'No inventory (quantity = 0)' : 'All products stored (including zero inventory)',
          inventorySummary: platform.platform_type === 'shopify' ? {
            fromAPI: variantsWithInventoryFromAPI || 0,
            fromProduct: variantsWithInventoryFromProduct || 0,
            zeroInventory: variantsWithNoInventory || 0,
          } : undefined,
        },
      });

      await updatePlatform(platform.id, {
        syncStatus: 'idle',
        lastSyncAt: completedAt,
      });

      const finalSyncLog = await updateSyncLog(syncLog.id, {
        status: itemsFailed > 0 ? 'partial' : 'success',
      });

      return NextResponse.json({
        success: true,
        syncLog: {
          itemsCreated,
          itemsUpdated,
          itemsFailed,
          itemsSkipped,
          status: finalSyncLog.status,
          message: itemsSkipped > 0 
            ? `${itemsCreated} created, ${itemsUpdated} updated, ${itemsFailed} failed, ${itemsSkipped} skipped`
            : `${itemsCreated} created, ${itemsUpdated} updated, ${itemsFailed} failed (all products stored, including zero inventory)`,
        },
      });
    } catch (error: any) {
      console.error('Sync error details:', error);
      const errorMessage = error.message || 'Sync failed';
      const detailedError = error.response?.data 
        ? JSON.stringify(error.response.data)
        : errorMessage;

      await updatePlatform(platform.id, {
        syncStatus: 'error',
        syncError: detailedError.substring(0, 500), // Limit error message length
      });

      await updateSyncLog(syncLog.id, {
        status: 'error',
        errorMessage: detailedError.substring(0, 1000),
        completedAt: new Date(),
        itemsProcessed: itemsCreated + itemsUpdated + itemsFailed,
      });

      return NextResponse.json(
        { 
          error: errorMessage,
          details: process.env.NODE_ENV === 'development' ? detailedError : undefined
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('Sync error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to start sync' },
      { status: 500 }
    );
  }
}

