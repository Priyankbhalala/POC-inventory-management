import axios, { AxiosInstance } from 'axios';

export interface WooCommerceProduct {
  id: number;
  name: string;
  description: string;
  sku: string;
  price: string;
  regular_price: string;
  stock_quantity: number;
  manage_stock: boolean;
  stock_status: string;
  variations?: Array<{
    id: number;
    sku: string;
    price: string;
    stock_quantity: number;
  }>;
  images: Array<{ src: string }>;
}

export interface WooCommerceOrder {
  id: number;
  order_number: number;
  line_items: Array<{
    id: number;
    product_id: number;
    variation_id: number;
    sku: string;
    quantity: number;
    price: string;
  }>;
  date_created: string;
  status: string;
}

export class WooCommerceIntegration {
  private client: AxiosInstance;
  private siteUrl: string;

  constructor(siteUrl: string, consumerKey: string, consumerSecret: string) {
    this.siteUrl = siteUrl.replace(/\/$/, '');
    this.client = axios.create({
      baseURL: `${this.siteUrl}/wp-json/wc/v3`,
      auth: {
        username: consumerKey,
        password: consumerSecret,
      },
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async getProducts(perPage = 100, page = 1): Promise<WooCommerceProduct[]> {
    try {
      const response = await this.client.get('/products', {
        params: { per_page: perPage, page },
      });
      return response.data || [];
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async getAllProducts(): Promise<WooCommerceProduct[]> {
    const allProducts: WooCommerceProduct[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      const products = await this.getProducts(100, page);
      if (products.length === 0) {
        hasMore = false;
      } else {
        allProducts.push(...products);
        page++;
        // Safety limit
        if (page > 100) break;
      }
    }

    return allProducts;
  }

  async getOrders(perPage = 100, page = 1, after?: string): Promise<WooCommerceOrder[]> {
    try {
      const params: any = { per_page: perPage, page };
      if (after) params.after = after;

      const response = await this.client.get('/orders', { params });
      return response.data || [];
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async updateProductStock(productId: number, quantity: number): Promise<void> {
    try {
      // Ensure quantity is a valid number
      const stockQuantity = Math.max(0, parseInt(quantity.toString()) || 0);
      
      const updateData: any = {
        manage_stock: true,
        stock_quantity: stockQuantity,
        stock_status: stockQuantity > 0 ? 'instock' : 'outofstock',
      };

      const response = await this.client.put(`/products/${productId}`, updateData);
      
      // Verify the update was successful
      if (response.data && response.data.stock_quantity !== undefined) {
        if (response.data.stock_quantity !== stockQuantity) {
          console.warn(`⚠️  Stock update response shows different quantity: expected ${stockQuantity}, got ${response.data.stock_quantity}`);
        }
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message;
      const errorDetails = error.response?.data;
      console.error(`WooCommerce stock update error for product ${productId}:`, errorMessage);
      if (errorDetails) {
        console.error(`Error details:`, JSON.stringify(errorDetails));
      }
      throw new Error(`WooCommerce API Error: ${errorMessage}`);
    }
  }

  async updateVariationStock(productId: number, variationId: number, quantity: number): Promise<void> {
    try {
      await this.client.put(`/products/${productId}/variations/${variationId}`, {
        stock_quantity: quantity,
        manage_stock: true,
      });
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async updateProduct(productId: number, updates: {
    name?: string;
    description?: string;
    regular_price?: string;
  }): Promise<void> {
    try {
      const updateData: any = {};
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.description !== undefined) updateData.description = updates.description;
      if (updates.regular_price !== undefined) updateData.regular_price = updates.regular_price;

      if (Object.keys(updateData).length === 0) {
        return; // Nothing to update
      }

      await this.client.put(`/products/${productId}`, updateData);
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async updateVariation(productId: number, variationId: number, updates: {
    regular_price?: string;
  }): Promise<void> {
    try {
      const updateData: any = {};
      if (updates.regular_price !== undefined) updateData.regular_price = updates.regular_price;

      if (Object.keys(updateData).length === 0) {
        return; // Nothing to update
      }

      await this.client.put(`/products/${productId}/variations/${variationId}`, updateData);
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  // Webhook management methods
  async listWebhooks(): Promise<Array<{ id: number; name: string; topic: string; delivery_url: string; status: string }>> {
    try {
      const response = await this.client.get('/webhooks');
      return response.data || [];
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async createWebhook(topic: string, deliveryUrl: string, name?: string): Promise<number> {
    try {
      const response = await this.client.post('/webhooks', {
        name: name || `Webhook: ${topic}`,
        topic: topic,
        delivery_url: deliveryUrl,
        status: 'active',
      });
      return response.data.id;
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async deleteWebhook(webhookId: number): Promise<void> {
    try {
      await this.client.delete(`/webhooks/${webhookId}`, {
        params: { force: true },
      });
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async createProduct(productData: {
    name: string;
    type?: string;
    regular_price: string;
    description?: string;
    sku?: string;
    manage_stock?: boolean;
    stock_quantity?: number;
    stock_status?: string;
    meta_data?: Array<{ key: string; value: string }>;
  }): Promise<any> {
    try {
      const response = await this.client.post('/products', productData);
      return response.data;
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async getProduct(productId: number): Promise<any> {
    try {
      const response = await this.client.get(`/products/${productId}`);
      return response.data;
    } catch (error: any) {
      throw new Error(`WooCommerce API Error: ${error.response?.data?.message || error.message}`);
    }
  }
}


