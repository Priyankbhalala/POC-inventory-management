import { NextRequest, NextResponse } from 'next/server';
import { createProduct, updateProduct } from '@/lib/db/products';
import { findPlatformsByUser, findPlatformById, getPlatformCredentials } from '@/lib/db/platforms';
import { ShopifyIntegration } from '@/lib/integrations/shopify';
import { WooCommerceIntegration } from '@/lib/integrations/woocommerce';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const userId = body.userId || 'default-user';

    // Validate required fields
    if (!body.centralSku || !body.productName) {
      return NextResponse.json(
        { error: 'centralSku and productName are required' },
        { status: 400 }
      );
    }

    // Validate quantities - platform quantities cannot exceed master quantity
    if (body.masterQuantity !== undefined && body.masterQuantity !== null) {
      const masterQty = parseFloat(body.masterQuantity.toString()) || 0;
      
      if (body.shopifyQuantity !== undefined && body.shopifyQuantity !== null) {
        const shopifyQty = parseInt(body.shopifyQuantity.toString()) || 0;
        if (shopifyQty > masterQty) {
          return NextResponse.json(
            { error: `Shopify quantity (${shopifyQty}) cannot exceed master quantity (${masterQty})` },
            { status: 400 }
          );
        }
      }
      
      if (body.woocommerceQuantity !== undefined && body.woocommerceQuantity !== null) {
        const woocommerceQty = parseInt(body.woocommerceQuantity.toString()) || 0;
        if (woocommerceQty > masterQty) {
          return NextResponse.json(
            { error: `WooCommerce quantity (${woocommerceQty}) cannot exceed master quantity (${masterQty})` },
            { status: 400 }
          );
        }
      }
      
      if (body.ebayQuantity !== undefined && body.ebayQuantity !== null) {
        const ebayQty = parseInt(body.ebayQuantity.toString()) || 0;
        if (ebayQty > masterQty) {
          return NextResponse.json(
            { error: `eBay quantity (${ebayQty}) cannot exceed master quantity (${masterQty})` },
            { status: 400 }
          );
        }
      }
    }

    // Calculate initial master quantity
    // If both platforms selected with different quantities, sum them
    // Otherwise use the provided masterQuantity or platform-specific quantity
    let initialMasterQuantity = body.masterQuantity || 0;
    
    if (body.selectedPlatforms && body.selectedPlatforms.length > 1) {
      // Both platforms selected - sum the quantities
      const shopifyQty = body.shopifyQuantity !== undefined ? parseInt(body.shopifyQuantity.toString()) || 0 : 0;
      const woocommerceQty = body.woocommerceQuantity !== undefined ? parseInt(body.woocommerceQuantity.toString()) || 0 : 0;
      initialMasterQuantity = shopifyQty + woocommerceQty;
    } else if (body.selectedPlatforms && body.selectedPlatforms.length === 1) {
      // Single platform selected - use platform-specific quantity or masterQuantity
      if (body.selectedPlatforms.includes('shopify') && body.shopifyQuantity !== undefined) {
        initialMasterQuantity = parseInt(body.shopifyQuantity.toString()) || 0;
      } else if (body.selectedPlatforms.includes('woocommerce') && body.woocommerceQuantity !== undefined) {
        initialMasterQuantity = parseInt(body.woocommerceQuantity.toString()) || 0;
      }
    }

    const product = await createProduct(userId, {
      centralSku: body.centralSku,
      productName: body.productName,
      description: body.description,
      barcode: body.barcode,
      masterQuantity: initialMasterQuantity,
      masterPrice: body.masterPrice || 0,
      mappingStatus: body.mappingStatus || 'mapped',
    });

    // Get available platforms
    const platforms = await findPlatformsByUser(userId);
    
    // Filter platforms based on user selection, or use all connected platforms if none selected
    const selectedPlatformTypes = body.selectedPlatforms || [];
    let shopifyPlatforms = platforms.filter(
      (p) => p.platformType === 'shopify' && p.isConnected
    );
    let woocommercePlatforms = platforms.filter(
      (p) => p.platformType === 'woocommerce' && p.isConnected
    );

    // If user selected specific platforms, only use those
    if (selectedPlatformTypes.length > 0) {
      shopifyPlatforms = shopifyPlatforms.filter(() => selectedPlatformTypes.includes('shopify'));
      woocommercePlatforms = woocommercePlatforms.filter(() => selectedPlatformTypes.includes('woocommerce'));
    }

    const platformMappings: any[] = [];

    // Create product on Shopify platforms
    if (shopifyPlatforms.length > 0) {
      // Create product on each connected Shopify platform
      for (const platform of shopifyPlatforms) {
        try {
          const platformRow = await findPlatformById(platform.id, userId);
          
          if (!platformRow || !platformRow.shop_domain) {
            console.warn(`⚠️  Platform ${platform.id} missing shop_domain, skipping`);
            continue;
          }

          const credentials = getPlatformCredentials(platformRow);
          const shopify = new ShopifyIntegration(platformRow.shop_domain, credentials.accessToken);

          // Create product on Shopify
          const shopifyResult = await shopify.createProduct({
            title: body.productName,
            body_html: body.description || '',
            variants: [{
              sku: body.centralSku,
              price: (body.masterPrice || 0).toString(),
              barcode: body.barcode || undefined,
            }],
          });

          // Get location ID for inventory update
          let locationId: string | undefined;
          try {
            const locations = await shopify.getLocations();
            if (locations.length > 0) {
              locationId = locations[0].id;
            }
          } catch (locError: any) {
            // Check if it's a permission error
            if (locError.message?.includes('read_locations') || locError.message?.includes('403')) {
              console.warn(
                `⚠️  Cannot get locations for platform ${platform.id}: Missing 'read_locations' permission. ` +
                `Inventory will be set using existing inventory levels if available. ` +
                `To fix: Reconnect your Shopify store with 'read_locations' scope enabled.`
              );
            } else {
              console.warn(`Could not get locations for platform ${platform.id}:`, locError.message);
            }
          }

          // Get inventory_item_id from the created variant
          let inventoryItemId: string | undefined;
          if (shopifyResult.variant?.inventory_item_id) {
            inventoryItemId = shopifyResult.variant.inventory_item_id.toString();
          } else if (shopifyResult.variant?.id) {
            // If inventory_item_id is not in the response, fetch the variant again
            try {
              const variantDetails = await shopify.getVariant(shopifyResult.variant.id.toString());
              inventoryItemId = variantDetails.inventory_item_id?.toString();
            } catch (variantError: any) {
              console.warn(`Could not fetch variant details:`, variantError.message);
            }
          }

          // Set inventory using Inventory Levels API (required for proper inventory tracking)
          // If we don't have locationId, try to get it from existing inventory levels
          if (!locationId && inventoryItemId) {
            try {
              // Try to get location from existing inventory levels (doesn't require read_locations)
              const inventoryLevels = await shopify.getInventoryLevels([inventoryItemId]);
              if (inventoryLevels.length > 0) {
                locationId = inventoryLevels[0].location_id.toString();
                console.log(`✅ Found location ID from existing inventory levels: ${locationId}`);
              }
            } catch (invLevelError: any) {
              // Silently fail - we'll try without locationId
            }
          }

          if (body.masterQuantity !== undefined && body.masterQuantity !== null && locationId && inventoryItemId) {
            // Try to set inventory with retry (Shopify may need a moment to enable inventory tracking)
            let inventorySet = false;
            const maxRetries = 2;
            
            for (let attempt = 0; attempt <= maxRetries; attempt++) {
              try {
                if (attempt > 0) {
                  // Wait a bit before retrying (Shopify may need time to enable inventory tracking)
                  await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
                  console.log(`🔄 Retrying inventory update (attempt ${attempt + 1}/${maxRetries + 1})...`);
                }
                
                await shopify.updateInventoryByItemId(
                  inventoryItemId,
                  body.masterQuantity,
                  locationId
                );
                console.log(`✅ Set inventory to ${body.masterQuantity} for product ${shopifyResult.product.id}`);
                inventorySet = true;
                break;
              } catch (invError: any) {
                const errorMessage = invError.message || '';
                const errorData = invError.response?.data;
                const isInventoryTrackingError = errorMessage.includes('inventory tracking') || 
                                                 errorMessage.includes('inventory_tracker') ||
                                                 errorMessage.includes('does not have inventory tracking') ||
                                                 (errorData && (
                                                   errorData.error?.includes('inventory tracking') || 
                                                   errorData.errors?.some((e: any) => e?.includes('inventory tracking'))
                                                 ));
                
                // If it's an inventory tracking error and we have retries left, try again
                if (isInventoryTrackingError && attempt < maxRetries) {
                  continue; // Retry
                }
                
                // Check for specific error types
                if (errorMessage.includes('read_locations')) {
                  console.warn(
                    `⚠️  Cannot set inventory: Missing 'read_locations' permission. ` +
                    `Product was created successfully, but inventory could not be set. ` +
                    `To fix: Reconnect your Shopify store with 'read_locations' scope enabled.`
                  );
                  break;
                } else if (errorMessage.includes('write_inventory')) {
                  console.warn(
                    `⚠️  Cannot set inventory: Missing 'write_inventory' permission. ` +
                    `Product was created successfully, but inventory could not be set. ` +
                    `To fix: Reconnect your Shopify store with 'write_inventory' scope enabled.`
                  );
                  break;
                } else if (isInventoryTrackingError) {
                  console.warn(
                    `⚠️  Cannot set inventory: Inventory tracking may not be fully enabled yet. ` +
                    `Product was created successfully with inventory tracking enabled. ` +
                    `The inventory should be set automatically. If not, you can update it manually in Shopify.`
                  );
                  break;
                } else {
                  console.error(`❌ Could not set inventory for new product:`, errorMessage);
                  // Log more details for debugging
                  if (errorData) {
                    console.error(`Inventory error details:`, JSON.stringify(errorData));
                  }
                  break;
                }
              }
            }
          } else {
            if (!locationId && inventoryItemId) {
              console.warn(
                `⚠️  Cannot set inventory: No location ID available. ` +
                `Product was created successfully, but inventory could not be set. ` +
                `This may be due to missing 'read_locations' permission. ` +
                `To fix: Reconnect your Shopify store with 'read_locations' scope enabled.`
              );
            } else if (!inventoryItemId) {
              console.warn(`⚠️  Cannot set inventory: No inventory_item_id available for variant ${shopifyResult.variant?.id}`);
            }
          }

          // Add platform mapping
          platformMappings.push({
            platformId: platform.id,
            platformType: 'shopify',
            externalId: shopifyResult.product.id.toString(),
            externalSku: body.centralSku,
            variantId: shopifyResult.variant?.id?.toString(),
            price: body.masterPrice || 0,
            quantity: body.shopifyQuantity !== undefined ? body.shopifyQuantity : (body.masterQuantity || 0),
            locationId: locationId,
            lastSyncedAt: new Date().toISOString(),
          });

          console.log(`✅ Created product on Shopify: ${platform.platformName} - Product ID: ${shopifyResult.product.id}`);
        } catch (syncError: any) {
          console.error(`❌ Error creating product on Shopify platform ${platform.id}:`, syncError.message);
          // Continue with other platforms even if one fails
        }
      }
    }

    // Create product on WooCommerce platforms
    if (woocommercePlatforms.length > 0) {
      for (const platform of woocommercePlatforms) {
        try {
          const platformRow = await findPlatformById(platform.id, userId);
          
          if (!platformRow || !platformRow.site_url) {
            console.warn(`⚠️  Platform ${platform.id} missing site_url, skipping`);
            continue;
          }

          const credentials = getPlatformCredentials(platformRow);
          const woocommerce = new WooCommerceIntegration(
            platformRow.site_url,
            credentials.consumerKey || '',
            credentials.consumerSecret || ''
          );

          // Determine quantity to use
          // Priority: woocommerceQuantity > masterQuantity > 0
          let quantityToUse = 0;
          if (body.woocommerceQuantity !== undefined && body.woocommerceQuantity !== null) {
            quantityToUse = parseInt(body.woocommerceQuantity.toString()) || 0;
          } else if (body.masterQuantity !== undefined && body.masterQuantity !== null) {
            quantityToUse = parseInt(body.masterQuantity.toString()) || 0;
          }
          
          console.log(`📦 Creating WooCommerce product with quantity: ${quantityToUse} (woocommerceQuantity: ${body.woocommerceQuantity}, masterQuantity: ${body.masterQuantity})`);

          // Create product on WooCommerce
          // Note: WooCommerce requires stock_quantity to be set even if 0, and manage_stock must be true
          const wcProductData: any = {
            name: body.productName,
            type: 'simple',
            regular_price: (body.masterPrice || 0).toString(),
            description: body.description || '',
            sku: body.centralSku,
            manage_stock: true,
            stock_quantity: Math.max(0, quantityToUse || 0), // Ensure non-negative
            stock_status: (quantityToUse || 0) > 0 ? 'instock' : 'outofstock',
            backorders: 'no', // Don't allow backorders
          };

          if (body.barcode) {
            wcProductData.meta_data = [
              { key: '_barcode', value: body.barcode }
            ];
          }

          const wcProduct = await woocommerce.createProduct(wcProductData);

          // Ensure stock is set correctly - WooCommerce sometimes needs an explicit update after creation
          try {
            // Always update stock explicitly to ensure it's set correctly
            await woocommerce.updateProductStock(wcProduct.id, quantityToUse);
            console.log(`✅ Set stock quantity to ${quantityToUse} for WooCommerce product ${wcProduct.id}`);
            
            // Verify the stock was set by fetching the product
            try {
              const verifiedProduct = await woocommerce.getProduct(wcProduct.id);
              console.log(`✅ Verified stock: Product ${wcProduct.id} has stock_quantity: ${verifiedProduct.stock_quantity}`);
              
              if (verifiedProduct.stock_quantity !== quantityToUse) {
                console.warn(`⚠️  Stock mismatch! Expected ${quantityToUse}, but product shows ${verifiedProduct.stock_quantity}`);
                // Try updating again with force
                await woocommerce.updateProductStock(wcProduct.id, quantityToUse);
                console.log(`🔄 Retried setting stock to ${quantityToUse}`);
              } else {
                console.log(`✅ Stock verified successfully: ${quantityToUse}`);
              }
            } catch (verifyError: any) {
              console.warn(`⚠️  Could not verify stock:`, verifyError.message);
            }
          } catch (stockError: any) {
            console.error(`❌ Could not set stock quantity after creation:`, stockError.message);
            if (stockError.response?.data) {
              console.error(`Stock error details:`, JSON.stringify(stockError.response.data));
            }
            // Continue anyway - product was created
          }

          console.log(`✅ Created product on WooCommerce: ${platform.platformName} - Product ID: ${wcProduct.id}, Stock: ${quantityToUse}`);

          // Add platform mapping
          platformMappings.push({
            platformId: platform.id,
            platformType: 'woocommerce',
            externalId: wcProduct.id.toString(),
            externalSku: body.centralSku,
            price: parseFloat(body.masterPrice || 0),
            quantity: quantityToUse,
            lastSyncedAt: new Date().toISOString(),
          });
        } catch (error: any) {
          console.error(`❌ Error creating product on WooCommerce platform ${platform.id}:`, error.message);
          // Log more details for debugging
          if (error.response?.data) {
            console.error(`WooCommerce error details:`, JSON.stringify(error.response.data));
          }
          // Continue with other platforms even if one fails
        }
      }
    }

    // Update product with platform mappings if any were created
    if (platformMappings.length > 0) {
      // Recalculate master quantity from all platform mappings
      const totalQuantity = platformMappings.reduce(
        (sum: number, m: any) => sum + (m.quantity || 0),
        0
      );

      const updatedProduct = await updateProduct(product.id, {
        platformMappings: platformMappings,
        masterQuantity: totalQuantity,
      });
      
      // Fetch the updated product to ensure we have all data
      const { findProductById } = await import('@/lib/db/products');
      const finalProduct = await findProductById(updatedProduct.id, userId);
      
      return NextResponse.json({
        success: true,
        product: {
          id: finalProduct?.id || updatedProduct.id,
          centralSku: finalProduct?.central_sku || updatedProduct.central_sku,
          productName: finalProduct?.product_name || updatedProduct.product_name,
          description: finalProduct?.description || updatedProduct.description,
          barcode: finalProduct?.barcode || updatedProduct.barcode,
          masterQuantity: finalProduct?.master_quantity || updatedProduct.master_quantity || totalQuantity,
          masterPrice: finalProduct?.master_price || updatedProduct.master_price,
          mappingStatus: finalProduct?.mapping_status || updatedProduct.mapping_status,
          platformMappings: finalProduct?.platform_mappings || updatedProduct.platform_mappings || platformMappings,
          createdAt: finalProduct?.created_at || updatedProduct.created_at,
          updatedAt: finalProduct?.updated_at || updatedProduct.updated_at,
        },
        syncedToShopify: platformMappings.some((m: any) => m.platformType === 'shopify'),
        syncedToWooCommerce: platformMappings.some((m: any) => m.platformType === 'woocommerce'),
      });
    }

    // If no platform mappings, still return the product with quantity
    // Fetch fresh product data to ensure quantity is included
    const { findProductById } = await import('@/lib/db/products');
    const freshProduct = await findProductById(product.id, userId);

    return NextResponse.json({
      success: true,
      product: {
        id: freshProduct?.id || product.id,
        centralSku: freshProduct?.central_sku || product.central_sku,
        productName: freshProduct?.product_name || product.product_name,
        description: freshProduct?.description || product.description,
        barcode: freshProduct?.barcode || product.barcode,
        masterQuantity: freshProduct?.master_quantity || product.master_quantity || initialMasterQuantity,
        masterPrice: freshProduct?.master_price || product.master_price,
        mappingStatus: freshProduct?.mapping_status || product.mapping_status,
        platformMappings: freshProduct?.platform_mappings || product.platform_mappings || [],
        createdAt: freshProduct?.created_at || product.created_at,
        updatedAt: freshProduct?.updated_at || product.updated_at,
      },
      syncedToShopify: false,
      syncedToWooCommerce: false,
    });
  } catch (error: any) {
    console.error('Create product error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create product' },
      { status: 500 }
    );
  }
}

