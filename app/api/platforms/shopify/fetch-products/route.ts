import { NextRequest, NextResponse } from 'next/server';
import { findPlatformById, getPlatformCredentials } from '@/lib/db/platforms';
import { findProductBySku, createProduct, updateProduct } from '@/lib/db/products';
import { ShopifyIntegration } from '@/lib/integrations/shopify';
import { autoMatchProduct, determineMappingStatus } from '@/lib/product-matching';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platformId, userId = 'default-user', limit = 10 } = body;

    if (!platformId) {
      return NextResponse.json({ error: 'Platform ID is required' }, { status: 400 });
    }

    const platform = await findPlatformById(platformId, userId);
    if (!platform || !platform.is_connected || platform.platform_type !== 'shopify') {
      return NextResponse.json({ error: 'Shopify platform not found' }, { status: 404 });
    }

    const credentials = getPlatformCredentials(platform);
    if (!credentials?.accessToken) {
      return NextResponse.json({ error: 'Invalid credentials: access token missing' }, { status: 401 });
    }

    const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);

    // Fetch products
    const result = await shopify.getProducts(limit);
    const products = result.products;

    if (!products || products.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No products found',
        products: [],
        inventoryMap: {},
      });
    }

    // Collect all variant IDs and inventory_item_ids
    const variantInventoryItemMap = new Map<string, { inventory_item_id?: string }>();
    const variantDetails: any[] = [];

    for (const product of products) {
      if (product.variants && product.variants.length > 0) {
        for (const variant of product.variants) {
          const variantId = variant.id.toString();
          variantInventoryItemMap.set(variantId, {
            inventory_item_id: variant.inventory_item_id?.toString(),
          });
          variantDetails.push({
            productId: product.id,
            productTitle: product.title,
            variantId: variant.id,
            variantSku: variant.sku || 'N/A',
            variantPrice: variant.price,
            inventoryItemId: variant.inventory_item_id || 'N/A',
            inventoryQuantity: variant.inventory_quantity || 0,
          });
        }
      }
    }

    // Fetch inventory levels (only if we have variants with inventory_item_ids)
    let inventoryMap = new Map<string, number>();
    if (variantInventoryItemMap.size > 0) {
      inventoryMap = await shopify.getInventoryLevelsForVariants(variantInventoryItemMap);
    }

    // Fetch locations for inventory location mapping
    let locations: Array<{ id: string; name: string }> = [];
    try {
      const shopifyLocations = await shopify.getLocations();
      locations = shopifyLocations.filter(loc => loc.active).map(loc => ({ id: loc.id, name: loc.name }));
    } catch (error: any) {
      // Locations are optional, continue without them
    }

    // Process and save products to database
    let itemsCreated = 0;
    let itemsUpdated = 0;
    let itemsSkipped = 0;
    let itemsFailed = 0;

    // Combine product data with inventory data and save to DB
    const productsWithInventory = await Promise.all(
      products.map(async (product) => {
        const variantsWithInventory = await Promise.all(
          (product.variants || []).map(async (variant: any) => {
            const variantId = variant.id.toString();
            const inventoryQuantity = inventoryMap.get(variantId) ?? variant.inventory_quantity ?? 0;
            const sku = variant.sku || `${product.id}-${variant.id}`;
            
            // Skip variants with no inventory
            if (!inventoryQuantity || inventoryQuantity === 0) {
              itemsSkipped++;
              return {
                id: variant.id,
                sku,
                price: variant.price,
                inventory_quantity: variant.inventory_quantity || 0,
                inventory_item_id: variant.inventory_item_id || null,
                actual_inventory: 0,
                barcode: variant.barcode || null,
                saved: false,
                reason: 'No inventory',
              };
            }

            try {
              // Auto-match product by SKU and/or barcode
              const matchResult = await autoMatchProduct(
                userId,
                sku,
                variant.barcode
              );

              let dbProduct = matchResult.product;
              const hasSku = !!sku && sku.trim() !== '';
              const hasBarcode = !!variant.barcode && variant.barcode.trim() !== '';

              // Determine mapping status
              const mappingStatus = determineMappingStatus(matchResult, hasSku, hasBarcode);

              if (!dbProduct) {
                // No match found - create new product
                try {
                  const centralSku = sku || `UNMAPPED-${product.id}-${variant.id}`;
                  
                  dbProduct = await createProduct(userId, {
                    centralSku,
                    productName: product.title,
                    description: product.body_html,
                    barcode: variant.barcode,
                    mappingStatus: mappingStatus.status,
                    unmappedReason: mappingStatus.reason,
                    masterQuantity: inventoryQuantity,
                    masterPrice: parseFloat(variant.price) || 0,
                  });
                  itemsCreated++;
                } catch (saveError: any) {
                  // If unique constraint error, try to find and update
                  if (saveError.code === '23505' || saveError.message?.includes('duplicate') || saveError.message?.includes('unique')) {
                    const foundProduct = await findProductBySku(sku, userId);
                    if (foundProduct) {
                      dbProduct = foundProduct;
                      itemsUpdated++;
                    } else {
                      itemsFailed++;
                      return {
                        id: variant.id,
                        sku,
                        price: variant.price,
                        inventory_quantity: variant.inventory_quantity || 0,
                        inventory_item_id: variant.inventory_item_id || null,
                        actual_inventory: inventoryQuantity,
                        barcode: variant.barcode || null,
                        saved: false,
                        reason: 'Failed to create/update product: duplicate SKU but product not found',
                      };
                    }
                  } else {
                    itemsFailed++;
                    return {
                      id: variant.id,
                      sku,
                      price: variant.price,
                      inventory_quantity: variant.inventory_quantity || 0,
                      inventory_item_id: variant.inventory_item_id || null,
                      actual_inventory: inventoryQuantity,
                      barcode: variant.barcode || null,
                      saved: false,
                      reason: saveError.message || 'Error creating product',
                    };
                  }
                }
              } else {
                // Match found - update existing product
                itemsUpdated++;
                
                // Update mapping status to mapped if it was unmapped
                const updateData: any = {};
                if (dbProduct.mapping_status === 'unmapped' || dbProduct.mapping_status === 'pending') {
                  updateData.mappingStatus = 'mapped';
                  updateData.unmappedReason = null;
                }
                
                // Update barcode if missing and we have one
                if (!dbProduct.barcode && variant.barcode) {
                  updateData.barcode = variant.barcode;
                }
                
                if (Object.keys(updateData).length > 0) {
                  await updateProduct(dbProduct.id, updateData);
                }
              }

              // Ensure dbProduct is not null before proceeding
              if (!dbProduct) {
                itemsFailed++;
                return {
                  id: variant.id,
                  sku,
                  price: variant.price,
                  inventory_quantity: variant.inventory_quantity || 0,
                  inventory_item_id: variant.inventory_item_id || null,
                  actual_inventory: inventoryQuantity,
                  barcode: variant.barcode || null,
                  saved: false,
                  reason: 'Failed to create/update product',
                };
              }

              // Get location info (use first location if multiple)
              const locationId = locations.length > 0 ? locations[0].id : undefined;
              const locationName = locations.length > 0 ? locations[0].name : undefined;

              // Update or add platform mapping
              const platformMappings = dbProduct.platform_mappings || [];
              const mappingIndex = platformMappings.findIndex(
                (m: any) => m.platformId === platform.id && m.externalSku === sku
              );

              const mapping = {
                platformId: platform.id,
                platformType: 'shopify' as const,
                externalId: product.id.toString(),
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
                (sum: number, m: any) => sum + (m.quantity || 0),
                0
              );

              // Update master price (average of all platforms)
              let masterPrice = dbProduct.master_price || 0;
              if (platformMappings.length > 0) {
                const prices = platformMappings.map((m: any) => m.price).filter((p: number) => p > 0);
                if (prices.length > 0) {
                  masterPrice = prices.reduce((sum: number, p: number) => sum + p, 0) / prices.length;
                }
              }

              // Update product with new mappings and quantities
              await updateProduct(dbProduct.id, {
                platformMappings,
                masterQuantity: totalQuantity,
                masterPrice,
              });

              return {
                id: variant.id,
                sku,
                price: variant.price,
                inventory_quantity: variant.inventory_quantity || 0,
                inventory_item_id: variant.inventory_item_id || null,
                actual_inventory: inventoryQuantity,
                barcode: variant.barcode || null,
                saved: true,
                productId: dbProduct.id,
                mappingStatus: dbProduct.mapping_status,
              };
            } catch (error: any) {
              itemsFailed++;
              return {
                id: variant.id,
                sku,
                price: variant.price,
                inventory_quantity: variant.inventory_quantity || 0,
                inventory_item_id: variant.inventory_item_id || null,
                actual_inventory: inventoryQuantity,
                barcode: variant.barcode || null,
                saved: false,
                reason: error.message || 'Error saving to database',
              };
            }
          })
        );

        return {
          id: product.id,
          title: product.title,
          vendor: product.vendor,
          product_type: product.product_type,
          variants: variantsWithInventory,
          total_variants: variantsWithInventory.length,
          total_inventory: variantsWithInventory.reduce((sum: number, v: any) => sum + (v.actual_inventory || 0), 0),
        };
      })
    );

    return NextResponse.json({
      success: true,
      message: `Fetched ${products.length} products with inventory`,
      store: platform.shop_domain,
      products: productsWithInventory,
      summary: {
        total_products: products.length,
        total_variants: variantDetails.length,
        variants_with_inventory: inventoryMap.size,
        inventory_fetched: inventoryMap.size > 0,
        saved_to_db: {
          created: itemsCreated,
          updated: itemsUpdated,
          skipped: itemsSkipped,
          failed: itemsFailed,
        },
      },
    });
  } catch (error: any) {
    // Only log errors, not all data
    const errorMessage = error.message || 'Failed to fetch products';
    const errorDetails = error.response?.data || error.stack;
    
    console.error('Error fetching products:', {
      message: errorMessage,
      status: error.response?.status,
      ...(process.env.NODE_ENV === 'development' && { details: errorDetails })
    });

    return NextResponse.json(
      { 
        error: errorMessage,
        ...(process.env.NODE_ENV === 'development' && { details: errorDetails })
      },
      { status: error.response?.status || 500 }
    );
  }
}

