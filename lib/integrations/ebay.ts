import axios, { AxiosInstance } from 'axios';

export interface eBayProduct {
  sku: string;
  title: string;
  price: {
    value: string;
    currency: string;
  };
  quantity: number;
  listingId?: string;
  itemId?: string;
}

export interface eBayOrder {
  orderId: string;
  orderFulfillmentStatus: string;
  lineItems: Array<{
    sku: string;
    quantity: number;
    price: string;
  }>;
  creationDate: string;
}

export class eBayIntegration {
  private client: AxiosInstance;
  private accessToken: string;
  private environment: 'sandbox' | 'production';

  constructor(accessToken: string, environment: 'sandbox' | 'production' = 'production') {
    this.accessToken = accessToken;
    this.environment = environment;
    const baseURL = environment === 'sandbox'
      ? 'https://api.sandbox.ebay.com'
      : 'https://api.ebay.com';

    this.client = axios.create({
      baseURL,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-EBAY-SOA-OPERATION-NAME': 'getInventoryItems',
      },
    });
  }

  async getInventoryItems(limit = 100, offset = 0): Promise<eBayProduct[]> {
    try {
      const response = await this.client.get('/sell/inventory/v1/inventory_item', {
        params: { limit, offset },
        headers: {
          'X-EBAY-SOA-OPERATION-NAME': 'getInventoryItems',
        },
      });

      const items = response.data.inventoryItems || [];
      return items.map((item: any) => ({
        sku: item.sku,
        title: item.product?.title || 'N/A',
        price: {
          value: item.product?.aspects?.price?.[0] || '0',
          currency: item.product?.aspects?.currency?.[0] || 'USD',
        },
        quantity: item.availability?.shipToLocationAvailability?.quantity || 0,
        itemId: item.sku,
      }));
    } catch (error: any) {
      throw new Error(`eBay API Error: ${error.response?.data?.errors?.[0]?.message || error.message}`);
    }
  }

  async getAllInventoryItems(): Promise<eBayProduct[]> {
    const allItems: eBayProduct[] = [];
    let offset = 0;
    const limit = 100;
    let hasMore = true;

    while (hasMore) {
      const items = await this.getInventoryItems(limit, offset);
      if (items.length === 0) {
        hasMore = false;
      } else {
        allItems.push(...items);
        offset += limit;
        // Safety limit
        if (offset > 10000) break;
      }
    }

    return allItems;
  }

  async getOrders(limit = 100, offset = 0): Promise<eBayOrder[]> {
    try {
      const response = await this.client.get('/sell/fulfillment/v1/order', {
        params: { limit, offset },
        headers: {
          'X-EBAY-SOA-OPERATION-NAME': 'getOrders',
        },
      });

      const orders = response.data.orders || [];
      return orders.map((order: any) => ({
        orderId: order.orderId,
        orderFulfillmentStatus: order.orderFulfillmentStatus,
        lineItems: order.lineItems?.map((item: any) => ({
          sku: item.sku || '',
          quantity: item.quantity || 0,
          price: item.lineItemCost?.value || '0',
        })) || [],
        creationDate: order.creationDate,
      }));
    } catch (error: any) {
      throw new Error(`eBay API Error: ${error.response?.data?.errors?.[0]?.message || error.message}`);
    }
  }

  async updateInventoryItem(sku: string, quantity: number): Promise<void> {
    try {
      await this.client.put(`/sell/inventory/v1/inventory_item/${sku}`, {
        availability: {
          shipToLocationAvailability: {
            quantity,
          },
        },
      }, {
        headers: {
          'X-EBAY-SOA-OPERATION-NAME': 'createOrReplaceInventoryItem',
        },
      });
    } catch (error: any) {
      throw new Error(`eBay API Error: ${error.response?.data?.errors?.[0]?.message || error.message}`);
    }
  }
}

