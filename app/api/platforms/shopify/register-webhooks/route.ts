import { NextRequest, NextResponse } from 'next/server';
import {
  findPlatformById,
  getPlatformCredentials,
  updatePlatform,
} from '@/lib/db/platforms';
import { ShopifyIntegration } from '@/lib/integrations/shopify';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platformId, userId = 'default-user' } = body;

    if (!platformId) {
      return NextResponse.json({ error: 'Platform ID is required' }, { status: 400 });
    }

    const platform = await findPlatformById(platformId, userId);
    if (!platform || !platform.is_connected || platform.platform_type !== 'shopify') {
      return NextResponse.json({ error: 'Shopify platform not found' }, { status: 404 });
    }

    const credentials = getPlatformCredentials(platform);
    const shopify = new ShopifyIntegration(platform.shop_domain!, credentials.accessToken);

    // Support tunnel URL for local development
    // Priority: TUNNEL_URL > NEXTAUTH_URL > localhost
    let APP_URL = process.env.TUNNEL_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';
    
    // Remove trailing slash if present
    APP_URL = APP_URL.replace(/\/$/, '');
    
    // Construct webhook URL - ensure no double slashes
    const webhookUrl = `${APP_URL}/api/webhooks/shopify`;
    
    // Validate URL format
    if (!webhookUrl.startsWith('http://') && !webhookUrl.startsWith('https://')) {
      return NextResponse.json(
        { error: `Invalid webhook URL format: ${webhookUrl}. Must start with http:// or https://` },
        { status: 400 }
      );
    }
    
    console.log(`🔗 Registering webhooks with URL: ${webhookUrl}`);
    console.log(`📋 Environment check:`, {
      TUNNEL_URL: process.env.TUNNEL_URL || 'not set',
      NEXTAUTH_URL: process.env.NEXTAUTH_URL || 'not set',
      APP_URL,
      webhookUrl,
    });

    // List of webhooks to register
    const webhooks = [
      { topic: 'products/create', address: webhookUrl },
      { topic: 'products/update', address: webhookUrl },
      { topic: 'products/delete', address: webhookUrl },
      { topic: 'inventory_levels/update', address: webhookUrl },
      { topic: 'orders/create', address: webhookUrl },
      { topic: 'orders/updated', address: webhookUrl },
    ];

    // First, list existing webhooks and delete ones with wrong URL
    try {
      const existingWebhooks = await shopify.listWebhooks();
      console.log(`📋 Found ${existingWebhooks.length} existing webhook(s)`);
      
      for (const existing of existingWebhooks) {
        // Delete webhooks with wrong URL (contains 'shopit' instead of 'shopify')
        if (existing.address && existing.address.includes('/api/webhooks/shopit')) {
          console.log(`🗑️  Deleting webhook with wrong URL: ${existing.topic} - ${existing.address}`);
          try {
            await shopify.deleteWebhook(existing.id);
            console.log(`✅ Deleted old webhook: ${existing.topic}`);
          } catch (deleteError: any) {
            console.warn(`⚠️  Could not delete webhook ${existing.id}: ${deleteError.message}`);
          }
        }
      }
    } catch (listError: any) {
      console.warn(`⚠️  Could not list existing webhooks: ${listError.message}`);
    }

    const registeredWebhooks = [];

    for (const webhook of webhooks) {
      try {
        const webhookId = await shopify.createWebhook(webhook.topic, webhook.address);
        registeredWebhooks.push({ 
          topic: webhook.topic, 
          id: webhookId, 
          status: 'success',
          url: webhook.address
        });
        console.log(`✅ Registered webhook: ${webhook.topic} → ${webhook.address}`);
      } catch (error: any) {
        // Check if webhook already exists
        if (error.message?.includes('already exist') || error.response?.status === 422) {
          // Try to find and update the existing webhook
          try {
            const existingWebhooks = await shopify.listWebhooks();
            const existing = existingWebhooks.find((w: any) => w.topic === webhook.topic);
            
            if (existing && existing.address !== webhook.address) {
              // Delete old webhook and create new one with correct URL
              console.log(`🔄 Updating webhook ${webhook.topic} URL from ${existing.address} to ${webhook.address}`);
              await shopify.deleteWebhook(existing.id);
              const newWebhookId = await shopify.createWebhook(webhook.topic, webhook.address);
              registeredWebhooks.push({ 
                topic: webhook.topic, 
                id: newWebhookId, 
                status: 'updated',
                url: webhook.address,
                message: 'Webhook URL updated'
              });
              console.log(`✅ Updated webhook: ${webhook.topic}`);
            } else {
              registeredWebhooks.push({ 
                topic: webhook.topic, 
                status: 'exists', 
                url: existing?.address || webhook.address,
                message: 'Webhook already registered with correct URL' 
              });
              console.log(`ℹ️  Webhook ${webhook.topic} already exists`);
            }
          } catch (updateError: any) {
            registeredWebhooks.push({ 
              topic: webhook.topic, 
              status: 'exists', 
              message: 'Webhook already registered' 
            });
            console.log(`ℹ️  Webhook ${webhook.topic} already exists`);
          }
        } else {
          console.error(`❌ Failed to register webhook ${webhook.topic}:`, error.message);
          registeredWebhooks.push({ 
            topic: webhook.topic, 
            status: 'failed', 
            error: error.message 
          });
        }
      }
    }

    // Save webhook URL to platform
    await updatePlatform(platform.id, {
      webhookUrl,
    });

    const successCount = registeredWebhooks.filter(w => w.status === 'success' || w.status === 'exists').length;

    return NextResponse.json({
      success: true,
      message: `Registered ${successCount} webhook(s)`,
      webhooks: registeredWebhooks,
    });
  } catch (error: any) {
    console.error('Webhook registration error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to register webhooks' },
      { status: 500 }
    );
  }
}


