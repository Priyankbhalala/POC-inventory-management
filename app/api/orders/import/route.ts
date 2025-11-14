import { NextRequest, NextResponse } from 'next/server';
import { findPlatformById, getPlatformCredentials } from '@/lib/db/platforms';
import { findOrderByExternalId, findLastOrderByPlatform, createOrder } from '@/lib/db/orders';
import { ShopifyIntegration } from '@/lib/integrations/shopify';
import { WooCommerceIntegration } from '@/lib/integrations/woocommerce';
import { eBayIntegration } from '@/lib/integrations/ebay';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platformId, userId = 'default-user', limit = 100 } = body;

    if (!platformId) {
      return NextResponse.json({ error: 'Platform ID is required' }, { status: 400 });
    }

    const platform = await findPlatformById(platformId, userId);
    if (!platform || !platform.is_connected) {
      return NextResponse.json({ error: 'Platform not found or not connected' }, { status: 404 });
    }

    const credentials = getPlatformCredentials(platform);
    let ordersImported = 0;
    let ordersSkipped = 0;
    let ordersFailed = 0;

    try {
      switch (platform.platform_type) {
        case 'shopify': {
          const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);
          
          // Get the most recent order we've synced
          const lastOrder = await findLastOrderByPlatform(userId, platform.id);

          const sinceId = lastOrder?.external_order_id;

          console.log(`Importing Shopify orders${sinceId ? ` since order ${sinceId}` : ' (all orders)'}...`);
          const orders = await shopify.getOrders(limit, sinceId);
          console.log(`Fetched ${orders.length} orders from Shopify`);

          for (const shopifyOrder of orders) {
            try {
              // Check if order already exists
              const existingOrder = await findOrderByExternalId(
                userId,
                platform.id,
                shopifyOrder.id.toString()
              );

              if (existingOrder) {
                ordersSkipped++;
                continue;
              }

              // Extract line items
              const lineItems = (shopifyOrder.line_items || []).map((item: any) => ({
                externalProductId: item.product_id?.toString() || '',
                externalVariantId: item.variant_id?.toString(),
                sku: item.sku || '',
                productName: item.name || '',
                quantity: item.quantity || 0,
                price: parseFloat(item.price) || 0,
                totalPrice: (item.quantity || 0) * (parseFloat(item.price) || 0),
              }));

              // Extract shipping address
              const shippingAddress = shopifyOrder.shipping_address ? {
                name: shopifyOrder.shipping_address.name,
                address1: shopifyOrder.shipping_address.address1,
                address2: shopifyOrder.shipping_address.address2,
                city: shopifyOrder.shipping_address.city,
                province: shopifyOrder.shipping_address.province,
                country: shopifyOrder.shipping_address.country,
                zip: shopifyOrder.shipping_address.zip,
              } : undefined;

              await createOrder(userId, {
                platformId: platform.id,
                platformType: 'shopify',
                externalOrderId: shopifyOrder.id.toString(),
                orderNumber: shopifyOrder.order_number?.toString(),
                status: shopifyOrder.financial_status || shopifyOrder.fulfillment_status || 'unknown',
                financialStatus: shopifyOrder.financial_status,
                fulfillmentStatus: shopifyOrder.fulfillment_status,
                totalAmount: parseFloat(shopifyOrder.total_price || '0') || 0,
                currency: shopifyOrder.currency || 'USD',
                lineItems,
                customerEmail: shopifyOrder.email,
                customerName: `${shopifyOrder.customer?.first_name || ''} ${shopifyOrder.customer?.last_name || ''}`.trim(),
                shippingAddress,
                createdAt: new Date(shopifyOrder.created_at),
              });

              ordersImported++;
              console.log(`✅ Imported order: ${shopifyOrder.order_number || shopifyOrder.id}`);
            } catch (error: any) {
              ordersFailed++;
              console.error(`❌ Error importing order ${shopifyOrder.id}:`, error.message);
            }
          }

          break;
        }

        case 'woocommerce': {
          // WooCommerce order import (similar structure)
          const wc = new WooCommerceIntegration(
            platform.site_url!,
            credentials.consumerKey,
            credentials.consumerSecret
          );
          
          // TODO: Implement WooCommerce order fetching
          console.log('WooCommerce order import not yet implemented');
          break;
        }

        case 'ebay': {
          // eBay order import (similar structure)
          const ebay = new eBayIntegration(credentials.accessToken, credentials.environment);
          
          // TODO: Implement eBay order fetching
          console.log('eBay order import not yet implemented');
          break;
        }

        default:
          return NextResponse.json({ error: 'Unsupported platform type' }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        summary: {
          ordersImported,
          ordersSkipped,
          ordersFailed,
          totalProcessed: ordersImported + ordersSkipped + ordersFailed,
        },
      });
    } catch (error: any) {
      console.error('Order import error:', error);
      return NextResponse.json(
        {
          success: false,
          error: error.message || 'Failed to import orders',
          summary: {
            ordersImported,
            ordersSkipped,
            ordersFailed,
            totalProcessed: ordersImported + ordersSkipped + ordersFailed,
          },
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('Order import error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to import orders' },
      { status: 500 }
    );
  }
}


