import { NextRequest, NextResponse } from 'next/server';
import { findProductById, updateProduct, deleteProduct } from '@/lib/db/products';
import { findPlatformById, getPlatformCredentials } from '@/lib/db/platforms';
import { ShopifyIntegration } from '@/lib/integrations/shopify';
import { WooCommerceIntegration } from '@/lib/integrations/woocommerce';
import { eBayIntegration } from '@/lib/integrations/ebay';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';
    const product = await findProductById(params.id, userId);

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      product: {
        id: product.id,
        centralSku: product.central_sku,
        productName: product.product_name,
        description: product.description,
        barcode: product.barcode,
        masterQuantity: product.master_quantity,
        masterPrice: product.master_price,
        mappingStatus: product.mapping_status,
        platformMappings: product.platform_mappings,
        createdAt: product.created_at,
        updatedAt: product.updated_at,
      },
    });
  } catch (error: any) {
    console.error('Get product error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to get product' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';
    const body = await request.json();

    // Verify product exists and belongs to user
    const existing = await findProductById(params.id, userId);
    if (!existing) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    // Validate quantities - platform quantities cannot exceed master quantity
    const masterQty = body.masterQuantity !== undefined && body.masterQuantity !== null 
      ? parseFloat(body.masterQuantity.toString()) || 0 
      : existing.master_quantity || 0;
    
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

    // Update platform mappings if platform-specific quantities are provided
    let updatedPlatformMappings = existing.platform_mappings || [];
    
    if (body.shopifyQuantity !== undefined) {
      // Update Shopify mappings with new quantity
      updatedPlatformMappings = updatedPlatformMappings.map((m: any) => {
        if (m.platformType === 'shopify') {
          // Distribute quantity across all Shopify variants (or set to first variant if only one)
          const shopifyMappings = updatedPlatformMappings.filter((mp: any) => mp.platformType === 'shopify' && mp.platformId === m.platformId);
          const quantityPerVariant = shopifyMappings.length > 0 ? Math.floor(body.shopifyQuantity / shopifyMappings.length) : body.shopifyQuantity;
          return { ...m, quantity: shopifyMappings.indexOf(m) === 0 ? body.shopifyQuantity - (quantityPerVariant * (shopifyMappings.length - 1)) : quantityPerVariant };
        }
        return m;
      });
    }
    
    if (body.woocommerceQuantity !== undefined) {
      // Update WooCommerce mappings with new quantity
      updatedPlatformMappings = updatedPlatformMappings.map((m: any) => {
        if (m.platformType === 'woocommerce') {
          // Distribute quantity across all WooCommerce variants (or set to first variant if only one)
          const woocommerceMappings = updatedPlatformMappings.filter((mp: any) => mp.platformType === 'woocommerce' && mp.platformId === m.platformId);
          const quantityPerVariant = woocommerceMappings.length > 0 ? Math.floor(body.woocommerceQuantity / woocommerceMappings.length) : body.woocommerceQuantity;
          return { ...m, quantity: woocommerceMappings.indexOf(m) === 0 ? body.woocommerceQuantity - (quantityPerVariant * (woocommerceMappings.length - 1)) : quantityPerVariant };
        }
        return m;
      });
    }
    
    if (body.ebayQuantity !== undefined) {
      // Update eBay mappings with new quantity
      updatedPlatformMappings = updatedPlatformMappings.map((m: any) => {
        if (m.platformType === 'ebay') {
          // Distribute quantity across all eBay items (or set to first item if only one)
          const ebayMappings = updatedPlatformMappings.filter((mp: any) => mp.platformType === 'ebay' && mp.platformId === m.platformId);
          const quantityPerItem = ebayMappings.length > 0 ? Math.floor(body.ebayQuantity / ebayMappings.length) : body.ebayQuantity;
          return { ...m, quantity: ebayMappings.indexOf(m) === 0 ? body.ebayQuantity - (quantityPerItem * (ebayMappings.length - 1)) : quantityPerItem };
        }
        return m;
      });
    }
    
    // Recalculate master quantity from all platform mappings
    const totalQuantity = updatedPlatformMappings.reduce(
      (sum: number, m: any) => sum + (m.quantity || 0),
      0
    );
    
    const finalMasterQuantity = body.masterQuantity !== undefined ? body.masterQuantity : totalQuantity;

    const product = await updateProduct(params.id, {
      productName: body.productName,
      description: body.description,
      barcode: body.barcode,
      masterQuantity: finalMasterQuantity,
      masterPrice: body.masterPrice,
      mappingStatus: body.mappingStatus,
      platformMappings: updatedPlatformMappings,
    });

    // Sync updates to Shopify if product has Shopify mappings
    const shopifyMappings = updatedPlatformMappings.filter(
      (m: any) => m.platformType === 'shopify'
    );

    if (shopifyMappings.length > 0) {
      try {
        // Get unique platform IDs
        const platformIds = [...new Set(shopifyMappings.map((m: any) => m.platformId))];

        // Sync to each Shopify platform
        for (const platformId of platformIds) {
          try {
            const platform = await findPlatformById(platformId, userId);
            if (!platform || !platform.is_connected || platform.platform_type !== 'shopify') {
              continue;
            }

            const credentials = getPlatformCredentials(platform);
            const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);

            // Get all mappings for this platform
            const platformMappings = shopifyMappings.filter((m: any) => m.platformId === platformId);
            if (platformMappings.length === 0) continue;

            // Get the first mapping to get product ID (all variants share the same product)
            const firstMapping = platformMappings[0];

            // Update product title and description if changed (only once per product)
            if (body.productName !== undefined || body.description !== undefined) {
              await shopify.updateProduct(firstMapping.externalId, {
                title: body.productName !== undefined ? body.productName : product.product_name,
                body_html: body.description !== undefined ? body.description : (product.description || ''),
              });
            }

            // Update all variants for this platform
            for (const mapping of platformMappings) {
              if (!mapping.variantId) continue;

              try {
                // Update variant price if changed
                if (body.masterPrice !== undefined) {
                  await shopify.updateVariant(mapping.variantId, {
                    price: body.masterPrice.toString(),
                  });
                }

                // Update inventory - use shopifyQuantity if provided, otherwise use masterQuantity
                const quantityToUpdate = body.shopifyQuantity !== undefined ? mapping.quantity : (body.masterQuantity !== undefined ? body.masterQuantity : undefined);
                
                if (quantityToUpdate !== undefined) {
                  try {
                    const variant = await shopify.getVariant(mapping.variantId);
                    const inventoryItemId = variant.inventory_item_id;
                    
                    if (inventoryItemId) {
                      await shopify.updateInventoryByItemId(
                        inventoryItemId.toString(),
                        quantityToUpdate,
                        mapping.locationId
                      );
                    }
                  } catch (variantError: any) {
                    // Check if it's a permission error (403)
                    const errorMessage = variantError.message || '';
                    const errorStatus = variantError.response?.status || variantError.status;
                    const isPermissionError = errorStatus === 403 || 
                                             errorMessage.includes('403') || 
                                             errorMessage.includes('Forbidden');
                    
                    if (isPermissionError) {
                      // Check which specific permission is missing
                      if (errorMessage.includes('read_locations')) {
                        console.warn(
                          `⚠️  Cannot update inventory for variant ${mapping.variantId}: Missing 'read_locations' permission. ` +
                          `Please reconnect your Shopify store to grant 'read_locations' permission. ` +
                          `Product name, price, and description were updated successfully. ` +
                          `To fix: Go to your dashboard, disconnect and reconnect your Shopify store.`
                        );
                      } else if (errorMessage.includes('write_inventory')) {
                        console.warn(
                          `⚠️  Cannot update inventory for variant ${mapping.variantId}: Missing 'write_inventory' permission. ` +
                          `Please reconnect your Shopify store to grant 'write_inventory' permission. ` +
                          `Product name, price, and description were updated successfully. ` +
                          `To fix: Go to your dashboard, disconnect and reconnect your Shopify store.`
                        );
                      } else {
                        console.warn(
                          `⚠️  Cannot update inventory for variant ${mapping.variantId}: Permission error. ` +
                          `Error: ${errorMessage}. ` +
                          `Product name, price, and description were updated successfully. ` +
                          `To fix: Go to your dashboard, disconnect and reconnect your Shopify store.`
                        );
                      }
                    } else {
                      console.warn(`Could not update inventory for variant ${mapping.variantId}:`, errorMessage);
                    }
                  }
                }

                // Update barcode if changed
                if (body.barcode !== undefined) {
                  await shopify.updateVariant(mapping.variantId, {
                    barcode: body.barcode || undefined,
                  });
                }
              } catch (variantError: any) {
                console.warn(`Error updating variant ${mapping.variantId}:`, variantError.message);
                // Continue with other variants
              }
            }

            console.log(`✅ Synced product updates to Shopify: ${platform.platform_name} (${platformMappings.length} variant(s))`);
          } catch (syncError: any) {
            console.error(`❌ Error syncing to Shopify platform ${platformId}:`, syncError.message);
            // Continue with other platforms even if one fails
          }
        }
      } catch (syncError: any) {
        console.error('❌ Error during Shopify sync:', syncError.message);
        // Don't fail the update if sync fails - product is already updated in DB
      }
    }

    // Sync updates to WooCommerce if product has WooCommerce mappings
    const woocommerceMappings = updatedPlatformMappings.filter(
      (m: any) => m.platformType === 'woocommerce'
    );

    if (woocommerceMappings.length > 0) {
      try {
        // Get unique platform IDs
        const platformIds = [...new Set(woocommerceMappings.map((m: any) => m.platformId))];

        // Sync to each WooCommerce platform
        for (const platformId of platformIds) {
          try {
            const platform = await findPlatformById(platformId, userId);
            if (!platform || !platform.is_connected || platform.platform_type !== 'woocommerce') {
              continue;
            }

            const credentials = getPlatformCredentials(platform);
            const woocommerce = new WooCommerceIntegration(
              platform.site_url!,
              credentials.consumerKey || '',
              credentials.consumerSecret || ''
            );

            // Get all mappings for this platform
            const platformMappings = woocommerceMappings.filter((m: any) => m.platformId === platformId);
            if (platformMappings.length === 0) continue;

            // Update all products/variants for this platform
            for (const mapping of platformMappings) {
              if (!mapping.externalId) continue;

              try {
                const productId = parseInt(mapping.externalId);
                if (isNaN(productId)) {
                  console.warn(`⚠️  Invalid WooCommerce product ID: ${mapping.externalId}`);
                  continue;
                }

                // Update product name and description if changed
                if (body.productName !== undefined || body.description !== undefined) {
                  try {
                    await woocommerce.updateProduct(productId, {
                      name: body.productName !== undefined ? body.productName : product.product_name,
                      description: body.description !== undefined ? body.description : (product.description || ''),
                    });
                  } catch (updateError: any) {
                    console.warn(`⚠️  Could not update product name/description for WooCommerce product ${productId}:`, updateError.message);
                  }
                }

                // Update inventory - use woocommerceQuantity if provided, otherwise use mapping quantity
                const quantityToUpdate = body.woocommerceQuantity !== undefined ? mapping.quantity : (body.masterQuantity !== undefined ? body.masterQuantity : undefined);
                
                if (quantityToUpdate !== undefined) {
                  try {
                    // Check if this is a variation (has variantId) or a simple product
                    if (mapping.variantId) {
                      // Update variation stock
                      const variationId = parseInt(mapping.variantId);
                      if (!isNaN(variationId)) {
                        await woocommerce.updateVariationStock(productId, variationId, quantityToUpdate);
                        console.log(`✅ Updated WooCommerce variation stock: Product ${productId}, Variation ${variationId}, Qty: ${quantityToUpdate}`);
                      }
                    } else {
                      // Update product stock
                      await woocommerce.updateProductStock(productId, quantityToUpdate);
                      console.log(`✅ Updated WooCommerce product stock: Product ${productId}, Qty: ${quantityToUpdate}`);
                    }
                  } catch (stockError: any) {
                    console.warn(`⚠️  Could not update stock for WooCommerce product ${productId}:`, stockError.message);
                  }
                }

                // Update price if changed
                if (body.masterPrice !== undefined) {
                  try {
                    if (mapping.variantId) {
                      // Update variation price
                      const variationId = parseInt(mapping.variantId);
                      if (!isNaN(variationId)) {
                        await woocommerce.updateVariation(productId, variationId, {
                          regular_price: body.masterPrice.toString(),
                        });
                      }
                    } else {
                      // Update product price
                      await woocommerce.updateProduct(productId, {
                        regular_price: body.masterPrice.toString(),
                      });
                    }
                  } catch (priceError: any) {
                    console.warn(`⚠️  Could not update price for WooCommerce product ${productId}:`, priceError.message);
                  }
                }
              } catch (variantError: any) {
                console.warn(`Error updating WooCommerce product ${mapping.externalId}:`, variantError.message);
                // Continue with other products even if one fails
              }
            }

            console.log(`✅ Synced product updates to WooCommerce: ${platform.platform_name} (${platformMappings.length} product(s))`);
          } catch (syncError: any) {
            console.error(`❌ Error syncing to WooCommerce platform ${platformId}:`, syncError.message);
            // Continue with other platforms even if one fails
          }
        }
      } catch (syncError: any) {
        console.error('❌ Error during WooCommerce sync:', syncError.message);
        // Don't fail the update if sync fails - product is already updated in DB
      }
    }

    // Sync updates to eBay if product has eBay mappings
    const ebayMappings = updatedPlatformMappings.filter(
      (m: any) => m.platformType === 'ebay'
    );

    if (ebayMappings.length > 0) {
      try {
        // Get unique platform IDs
        const platformIds = [...new Set(ebayMappings.map((m: any) => m.platformId))];

        // Sync to each eBay platform
        for (const platformId of platformIds) {
          try {
            const platform = await findPlatformById(platformId, userId);
            if (!platform || !platform.is_connected || platform.platform_type !== 'ebay') {
              continue;
            }

            const credentials = getPlatformCredentials(platform);
            const ebay = new eBayIntegration(credentials.accessToken, credentials.environment || 'production');

            // Get all mappings for this platform
            const platformMappings = ebayMappings.filter((m: any) => m.platformId === platformId);
            if (platformMappings.length === 0) continue;

            // Update all items for this platform
            for (const mapping of platformMappings) {
              if (!mapping.externalSku) continue;

              try {
                // Update inventory - use ebayQuantity if provided, otherwise use mapping quantity
                const quantityToUpdate = body.ebayQuantity !== undefined ? mapping.quantity : (body.masterQuantity !== undefined ? body.masterQuantity : undefined);
                
                if (quantityToUpdate !== undefined) {
                  try {
                    await ebay.updateInventoryItem(mapping.externalSku, quantityToUpdate);
                    console.log(`✅ Updated eBay inventory: SKU ${mapping.externalSku}, Qty: ${quantityToUpdate}`);
                  } catch (stockError: any) {
                    console.warn(`⚠️  Could not update inventory for eBay item ${mapping.externalSku}:`, stockError.message);
                  }
                }
              } catch (itemError: any) {
                console.warn(`Error updating eBay item ${mapping.externalSku}:`, itemError.message);
                // Continue with other items even if one fails
              }
            }

            console.log(`✅ Synced product updates to eBay: ${platform.platform_name} (${platformMappings.length} item(s))`);
          } catch (syncError: any) {
            console.error(`❌ Error syncing to eBay platform ${platformId}:`, syncError.message);
            // Continue with other platforms even if one fails
          }
        }
      } catch (syncError: any) {
        console.error('❌ Error during eBay sync:', syncError.message);
        // Don't fail the update if sync fails - product is already updated in DB
      }
    }

    return NextResponse.json({
      success: true,
      product: {
        id: product.id,
        centralSku: product.central_sku,
        productName: product.product_name,
        description: product.description,
        barcode: product.barcode,
        masterQuantity: product.master_quantity,
        masterPrice: product.master_price,
        mappingStatus: product.mapping_status,
        createdAt: product.created_at,
        updatedAt: product.updated_at,
      },
    });
  } catch (error: any) {
    console.error('Update product error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update product' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';

    // Verify product exists and belongs to user
    const existing = await findProductById(params.id, userId);
    if (!existing) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    // Delete product on Shopify if it has Shopify mappings
    const shopifyMappings = existing.platform_mappings.filter(
      (m: any) => m.platformType === 'shopify'
    );

    if (shopifyMappings.length > 0) {
      try {
        // Get unique platform IDs
        const platformIds = [...new Set(shopifyMappings.map((m: any) => m.platformId))];

        // Delete from each Shopify platform
        for (const platformId of platformIds) {
          try {
            const platform = await findPlatformById(platformId, userId);
            if (!platform || !platform.is_connected || platform.platform_type !== 'shopify') {
              continue;
            }

            const credentials = getPlatformCredentials(platform);
            const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);

            // Get all mappings for this platform
            const platformMappings = shopifyMappings.filter((m: any) => m.platformId === platformId);
            if (platformMappings.length === 0) continue;

            // Get unique product IDs (externalId) - all variants share the same product
            const productIds = [...new Set(platformMappings.map((m: any) => m.externalId))];

            // Delete each unique product on Shopify
            for (const productId of productIds) {
              try {
                await shopify.deleteProduct(productId);
                console.log(`✅ Deleted product on Shopify: ${platform.platform_name} - Product ID: ${productId}`);
              } catch (deleteError: any) {
                // Check if it's a permission error
                if (deleteError.message?.includes('403') || deleteError.message?.includes('Forbidden')) {
                  console.warn(
                    `⚠️  Cannot delete product on Shopify: Missing 'write_products' permission. ` +
                    `Product was deleted locally, but could not be deleted on Shopify. ` +
                    `To fix: Reconnect your Shopify store with 'write_products' scope enabled.`
                  );
                } else if (deleteError.message?.includes('404') || deleteError.message?.includes('Not Found')) {
                  console.log(`ℹ️  Product ${productId} already deleted on Shopify`);
                } else {
                  console.error(`❌ Error deleting product ${productId} on Shopify:`, deleteError.message);
                }
              }
            }
          } catch (syncError: any) {
            console.error(`❌ Error syncing deletion to Shopify platform ${platformId}:`, syncError.message);
            // Continue with other platforms even if one fails
          }
        }
      } catch (syncError: any) {
        console.error('❌ Error during Shopify deletion sync:', syncError.message);
        // Don't fail the delete if sync fails - product is already deleted in DB
      }
    }

    // Delete product from local database
    await deleteProduct(params.id, userId);

    return NextResponse.json({
      success: true,
      message: 'Product deleted successfully',
      deletedFromShopify: shopifyMappings.length > 0,
    });
  } catch (error: any) {
    console.error('Delete product error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete product' },
      { status: 500 }
    );
  }
}

