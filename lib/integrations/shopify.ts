import axios, { AxiosInstance } from 'axios';

export interface ShopifyProduct {
  id: string;
  title: string;
  body_html: string;
  vendor: string;
  product_type: string;
  variants: Array<{
    id: string;
    sku: string;
    price: string;
    inventory_quantity?: number;
    inventory_item_id?: string;
    barcode?: string;
  }>;
  images: Array<{ src: string }>;
}

export interface ShopifyInventoryLevel {
  inventory_item_id: string;
  location_id: string;
  available: number;
  updated_at: string;
}

export interface ShopifyOrder {
  id: string;
  order_number?: number;
  line_items?: Array<{
    id: string;
    product_id?: string;
    variant_id?: string;
    sku?: string;
    name?: string;
    quantity?: number;
    price?: string;
  }>;
  created_at: string;
  financial_status?: string;
  fulfillment_status?: string;
  total_price?: string;
  currency?: string;
  email?: string;
  customer?: {
    first_name?: string;
    last_name?: string;
  };
  shipping_address?: {
    name?: string;
    address1?: string;
    address2?: string;
    city?: string;
    province?: string;
    country?: string;
    zip?: string;
  };
}

export class ShopifyIntegration {
  private client: AxiosInstance;
  private shopDomain: string;
  private accessToken: string;

  constructor(shopDomain: string, accessToken: string) {
    this.shopDomain = shopDomain.replace(/\.myshopify\.com$/, '');
    this.accessToken = accessToken;
    this.client = axios.create({
      baseURL: `https://${this.shopDomain}.myshopify.com/admin/api/2024-10`,
      headers: {
        'X-Shopify-Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
      timeout: 30000, // 30 second timeout
    });
  }

  async getProducts(limit = 250, pageInfo?: string): Promise<{
    products: ShopifyProduct[];
    nextPageInfo?: string;
  }> {
    try {
      const params: any = { limit };
      if (pageInfo) params.page_info = pageInfo;

      const response = await this.client.get('/products.json', { 
        params,
        // Request inventory_item_id in the response
        headers: {
          ...this.client.defaults.headers,
        }
      });
      
      if (!response.data) {
        throw new Error('No data received from Shopify API');
      }

      const linkHeader = response.headers.link;
      let nextPageInfo: string | undefined;

      if (linkHeader) {
        const nextMatch = linkHeader.match(/<[^>]*page_info=([^&>]+)[^>]*>; rel="next"/);
        if (nextMatch) {
          nextPageInfo = decodeURIComponent(nextMatch[1]);
        }
      }

      const products = response.data.products || [];

      // Ensure inventory_item_id is included in variants
      products.forEach((product: any) => {
        if (product.variants) {
          product.variants.forEach((variant: any) => {
            // inventory_item_id should be included in the response
            if (!variant.inventory_item_id && variant.inventory_item_id !== null) {
              // Only warn in development mode
              if (process.env.NODE_ENV === 'development') {
                console.warn(`Variant ${variant.id} missing inventory_item_id`);
              }
            }
          });
        }
      });

      return {
        products,
        nextPageInfo,
      };
    } catch (error: any) {
      const errorMessage = error.response?.data?.errors 
        ? JSON.stringify(error.response.data.errors)
        : error.message || 'Unknown error';
      console.error('Shopify API Error:', errorMessage, error.response?.status);
      throw new Error(`Shopify API Error: ${errorMessage}`);
    }
  }

  async getAllProducts(): Promise<ShopifyProduct[]> {
    const allProducts: ShopifyProduct[] = [];
    let pageInfo: string | undefined;
    let pageCount = 0;
    const maxPages = 100; // Safety limit

    try {
      do {
        const result = await this.getProducts(250, pageInfo);
        allProducts.push(...result.products);
        pageInfo = result.nextPageInfo;
        pageCount++;
        
        // Safety check to prevent infinite loops
        if (pageCount >= maxPages) {
          console.warn(`Reached maximum page limit (${maxPages}). Stopping pagination.`);
          break;
        }
      } while (pageInfo);

      console.log(`Total products fetched: ${allProducts.length}`);
      return allProducts;
    } catch (error: any) {
      console.error('Error fetching all products:', error);
      throw error;
    }
  }

  async getOrders(limit = 250, sinceId?: string): Promise<ShopifyOrder[]> {
    try {
      const params: any = { limit, status: 'any' };
      if (sinceId) params.since_id = sinceId;

      const response = await this.client.get('/orders.json', { params });
      return response.data.orders || [];
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async getInventoryLevels(inventoryItemIds: string[]): Promise<ShopifyInventoryLevel[]> {
    try {
      if (inventoryItemIds.length === 0) return [];

      // Shopify API allows up to 50 inventory_item_ids per request
      const batchSize = 50;
      const allLevels: ShopifyInventoryLevel[] = [];

      for (let i = 0; i < inventoryItemIds.length; i += batchSize) {
        const batch = inventoryItemIds.slice(i, i + batchSize);
        const response = await this.client.get('/inventory_levels.json', {
          params: { inventory_item_ids: batch.join(',') },
        });

        if (response.data.inventory_levels) {
          allLevels.push(...response.data.inventory_levels);
        }
      }

      return allLevels;
    } catch (error: any) {
      console.error('Error fetching inventory levels:', error);
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async getInventoryLevelsForVariants(variantMap: Map<string, { inventory_item_id?: string }>): Promise<Map<string, number>> {
    const inventoryMap = new Map<string, number>();
    
    if (variantMap.size === 0) {
      console.warn('⚠️  No variants provided for inventory fetching');
      return inventoryMap;
    }

    // Collect all inventory_item_ids from variants
    const allInventoryItemIds: string[] = [];
    const variantIdToInventoryItemId = new Map<string, string>();
    let variantsWithoutInventoryItemId = 0;

    for (const [variantId, variant] of variantMap.entries()) {
      if (variant.inventory_item_id) {
        const itemId = variant.inventory_item_id.toString();
        allInventoryItemIds.push(itemId);
        variantIdToInventoryItemId.set(variantId, itemId);
      } else {
        variantsWithoutInventoryItemId++;
      }
    }

    console.log(`📦 Found ${allInventoryItemIds.length} variants with inventory_item_id, ${variantsWithoutInventoryItemId} without`);

    if (allInventoryItemIds.length === 0) {
      console.warn('⚠️  No inventory_item_ids found in variants. Inventory levels cannot be fetched from Inventory API.');
      console.warn('⚠️  This might indicate missing read_inventory permission or products without inventory tracking.');
      return inventoryMap;
    }

    try {
      // Get inventory levels for all inventory items
      console.log(`🔄 Fetching inventory levels for ${allInventoryItemIds.length} inventory items...`);
      const inventoryLevels = await this.getInventoryLevels(allInventoryItemIds);
      console.log(`✅ Successfully fetched ${inventoryLevels.length} inventory level records`);

      // Create a map of inventory_item_id to total available quantity (sum across all locations)
      const inventoryByItemId = new Map<string, number>();
      inventoryLevels.forEach((level) => {
        const itemId = level.inventory_item_id.toString();
        const current = inventoryByItemId.get(itemId) || 0;
        inventoryByItemId.set(itemId, current + level.available);
      });

      // Map variant IDs to inventory quantities
      let variantsWithInventory = 0;
      let variantsWithZeroInventory = 0;
      for (const [variantId, inventoryItemId] of variantIdToInventoryItemId.entries()) {
        const quantity = inventoryByItemId.get(inventoryItemId) || 0;
        inventoryMap.set(variantId, quantity);
        if (quantity > 0) {
          variantsWithInventory++;
        } else {
          variantsWithZeroInventory++;
        }
      }

      console.log(`📊 Inventory summary: ${variantsWithInventory} variants with inventory > 0, ${variantsWithZeroInventory} variants with 0 inventory`);
      return inventoryMap;
    } catch (error: any) {
      console.error('❌ Error fetching inventory for variants:', error);
      console.error('❌ Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      
      // Check if it's a permission error
      if (error.response?.status === 403 || error.response?.status === 401) {
        console.error('❌ PERMISSION ERROR: The app may not have read_inventory permission. Please check Shopify app permissions.');
      }
      
      // Return empty map on error, will fall back to variant.inventory_quantity
      console.warn('⚠️  Falling back to variant.inventory_quantity from products API');
      return inventoryMap;
    }
  }

  async getLocations(): Promise<Array<{ id: string; name: string; active: boolean }>> {
    try {
      const response = await this.client.get('/locations.json');
      return (response.data.locations || []).map((loc: any) => ({
        id: loc.id.toString(),
        name: loc.name,
        active: loc.active,
      }));
    } catch (error: any) {
      // Check if it's a permission error (403)
      if (error.response?.status === 403) {
        const errorData = error.response?.data;
        const errorMessage = errorData?.error || errorData?.errors || 'Forbidden';
        
        if (errorMessage.includes('read_locations') || errorMessage.includes('locations')) {
          throw new Error(
            `403 Forbidden: Missing 'read_locations' permission. ` +
            `Please reconnect your Shopify store with 'read_locations' scope enabled. ` +
            `Error: ${errorMessage}`
          );
        }
        
        throw new Error(
          `403 Forbidden: ${errorMessage}. ` +
          `Please reconnect your Shopify store to grant required permissions.`
        );
      }
      
      console.error('Error fetching locations:', error);
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async updateInventory(variantId: string, quantity: number, locationId?: string): Promise<void> {
    try {
      // First, get inventory levels
      const inventoryResponse = await this.client.get(`/inventory_levels.json`, {
        params: { inventory_item_ids: variantId },
      });

      if (inventoryResponse.data.inventory_levels.length === 0) {
        throw new Error('Inventory level not found');
      }

      const inventoryLevelId = inventoryResponse.data.inventory_levels[0].inventory_item_id;
      const locId = locationId || inventoryResponse.data.inventory_levels[0].location_id;

      await this.client.post('/inventory_levels/set.json', {
        location_id: locId,
        inventory_item_id: inventoryLevelId,
        available: quantity,
      });
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async updateProduct(productId: string, updates: {
    title?: string;
    body_html?: string;
  }): Promise<void> {
    try {
      const updateData: any = {};
      if (updates.title !== undefined) updateData.title = updates.title;
      if (updates.body_html !== undefined) updateData.body_html = updates.body_html;

      if (Object.keys(updateData).length === 0) {
        return; // Nothing to update
      }

      await this.client.put(`/products/${productId}.json`, {
        product: updateData,
      });
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async updateVariant(variantId: string, updates: {
    price?: string;
    sku?: string;
    barcode?: string;
  }): Promise<void> {
    try {
      const updateData: any = {};
      if (updates.price !== undefined) updateData.price = updates.price;
      if (updates.sku !== undefined) updateData.sku = updates.sku;
      if (updates.barcode !== undefined) updateData.barcode = updates.barcode;

      if (Object.keys(updateData).length === 0) {
        return; // Nothing to update
      }

      await this.client.put(`/variants/${variantId}.json`, {
        variant: updateData,
      });
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async updateInventoryByItemId(inventoryItemId: string, quantity: number, locationId?: string): Promise<void> {
    try {
      let locId = locationId;
      
      // If locationId is not provided, try to get it from existing inventory levels
      if (!locId) {
        try {
          // First, try to get existing inventory levels for this item to find a location
          const inventoryResponse = await this.client.get('/inventory_levels.json', {
            params: { inventory_item_ids: inventoryItemId },
          });

          if (inventoryResponse.data.inventory_levels && inventoryResponse.data.inventory_levels.length > 0) {
            // Use the first location found
            locId = inventoryResponse.data.inventory_levels[0].location_id.toString();
          } else {
            // If no inventory levels exist, try to get locations (requires read_locations permission)
            try {
              const locations = await this.getLocations();
              if (locations.length === 0) {
                throw new Error('No locations found');
              }
              locId = locations[0].id;
            } catch (locationError: any) {
              // If we can't get locations, throw a helpful error
              if (locationError.response?.status === 403) {
                throw new Error(
                  `403 Forbidden: Missing 'read_locations' permission. ` +
                  `Please reconnect your Shopify store with 'read_locations' scope enabled, ` +
                  `or ensure your product mappings include locationId.`
                );
              }
              throw locationError;
            }
          }
        } catch (inventoryError: any) {
          // If we can't get inventory levels, try getting locations directly
          if (inventoryError.response?.status === 403 && inventoryError.message?.includes('read_locations')) {
            throw inventoryError; // Re-throw if it's already about read_locations
          }
          
          // Try to get locations as fallback
          try {
            const locations = await this.getLocations();
            if (locations.length === 0) {
              throw new Error('No locations found');
            }
            locId = locations[0].id;
          } catch (locationError: any) {
            if (locationError.response?.status === 403) {
              throw new Error(
                `403 Forbidden: Missing 'read_locations' permission. ` +
                `Please reconnect your Shopify store with 'read_locations' scope enabled, ` +
                `or ensure your product mappings include locationId.`
              );
            }
            throw locationError;
          }
        }
      }

      if (!locId) {
        throw new Error('Location ID is required but could not be determined');
      }

      await this.client.post('/inventory_levels/set.json', {
        location_id: locId,
        inventory_item_id: inventoryItemId,
        available: quantity,
      });
    } catch (error: any) {
      // Provide more helpful error messages for permission errors
      if (error.response?.status === 403) {
        const errorData = error.response?.data;
        const errorMessage = errorData?.error || errorData?.errors || 'Forbidden';
        
        // Check if it's about read_locations
        if (errorMessage.includes('read_locations') || errorMessage.includes('locations')) {
          throw new Error(
            `403 Forbidden: Missing 'read_locations' permission. ` +
            `Please reconnect your Shopify store with 'read_locations' scope enabled. ` +
            `Error: ${errorMessage}`
          );
        }
        
        // Check if it's about write_inventory
        if (errorMessage.includes('write_inventory') || errorMessage.includes('inventory')) {
          throw new Error(
            `403 Forbidden: Missing 'write_inventory' permission. ` +
            `Please reconnect your Shopify store with 'write_inventory' scope enabled. ` +
            `Error: ${errorMessage}`
          );
        }
        
        // Generic 403 error
        throw new Error(
          `403 Forbidden: ${errorMessage}. ` +
          `Please reconnect your Shopify store to grant required permissions.`
        );
      }
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async getVariant(variantId: string): Promise<any> {
    try {
      const response = await this.client.get(`/variants/${variantId}.json`);
      return response.data.variant;
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async deleteProduct(productId: string): Promise<void> {
    try {
      await this.client.delete(`/products/${productId}.json`);
    } catch (error: any) {
      // If product is already deleted (404), that's okay
      if (error.response?.status === 404) {
        console.log(`Product ${productId} already deleted on Shopify`);
        return;
      }
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async createProduct(productData: {
    title: string;
    body_html?: string;
    vendor?: string;
    product_type?: string;
    variants?: Array<{
      sku?: string;
      price: string;
      barcode?: string;
    }>;
  }): Promise<{ product: any; variant: any }> {
    try {
      // Prepare product data for Shopify
      const shopifyProduct: any = {
        title: productData.title,
        body_html: productData.body_html || '',
        vendor: productData.vendor || '',
        product_type: productData.product_type || '',
      };

      // Add variants if provided
      // Note: We don't set inventory_quantity here because Shopify requires using Inventory Levels API
      // But we MUST enable inventory_management to allow inventory tracking
      if (productData.variants && productData.variants.length > 0) {
        shopifyProduct.variants = productData.variants.map(v => ({
          sku: v.sku || '',
          price: v.price,
          barcode: v.barcode || '',
          inventory_management: 'shopify', // Enable inventory tracking
          inventory_policy: 'deny', // Deny orders when out of stock
          // Don't set inventory_quantity here - use Inventory Levels API instead
        }));
      } else {
        // Create a default variant if none provided
        shopifyProduct.variants = [{
          sku: '',
          price: '0.00',
          inventory_management: 'shopify', // Enable inventory tracking
          inventory_policy: 'deny', // Deny orders when out of stock
        }];
      }

      const response = await this.client.post('/products.json', {
        product: shopifyProduct,
      });

      const createdProduct = response.data.product;
      const createdVariant = createdProduct.variants && createdProduct.variants.length > 0 
        ? createdProduct.variants[0] 
        : null;

      // Ensure inventory_item_id is included - fetch variant if needed
      if (createdVariant && !createdVariant.inventory_item_id && createdVariant.id) {
        try {
          const variantDetails = await this.getVariant(createdVariant.id.toString());
          if (variantDetails.inventory_item_id) {
            createdVariant.inventory_item_id = variantDetails.inventory_item_id;
          }
        } catch (variantError: any) {
          console.warn(`Could not fetch variant details for inventory_item_id:`, variantError.message);
        }
      }

      return {
        product: createdProduct,
        variant: createdVariant,
      };
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async createWebhook(topic: string, address: string): Promise<string> {
    try {
      const response = await this.client.post('/webhooks.json', {
        webhook: {
          topic,
          address,
          format: 'json',
        },
      });
      return response.data.webhook.id;
    } catch (error: any) {
      // Check if webhook already exists (422 status)
      if (error.response?.status === 422) {
        const errorMsg = error.response?.data?.errors || 'Webhook may already exist';
        throw new Error(`Webhook for ${topic} already exists or invalid: ${JSON.stringify(errorMsg)}`);
      }
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async listWebhooks(): Promise<any[]> {
    try {
      const response = await this.client.get('/webhooks.json');
      return response.data.webhooks || [];
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }

  async deleteWebhook(webhookId: string): Promise<void> {
    try {
      await this.client.delete(`/webhooks/${webhookId}.json`);
    } catch (error: any) {
      throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
    }
  }
}

