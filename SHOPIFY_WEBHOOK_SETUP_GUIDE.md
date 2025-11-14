# How to Add Webhooks to Your Shopify App - Complete Guide

This guide will walk you through setting up webhooks for real-time inventory synchronization with Shopify.

## What are Webhooks?

Webhooks allow Shopify to automatically notify your application when events occur (like product updates, inventory changes, new orders). This enables real-time synchronization without manual syncing.

## Prerequisites

- ✅ Shopify app already created and connected
- ✅ Your application is running and accessible via HTTPS (or ngrok for local testing)
- ✅ Webhook endpoint already implemented in your code

## Step 1: Get Your Webhook URL

Your webhook endpoint is already set up at:
```
http://localhost:3000/api/webhooks/shopify
```

**For Production:**
```
https://yourdomain.com/api/webhooks/shopify
```

**For Local Testing:**
You need to expose your localhost using a tunnel. See **[LOCALHOST_TUNNELING_GUIDE.md](./LOCALHOST_TUNNELING_GUIDE.md)** for complete instructions.

Quick example with ngrok:
```
https://your-ngrok-url.ngrok-free.app/api/webhooks/shopify
```

## Step 2: Set Up Webhook Secret (Optional but Recommended)

1. **Generate a webhook secret:**
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. **Add to your `.env` file:**
   ```env
   SHOPIFY_WEBHOOK_SECRET=your-generated-secret-here
   ```

3. **Restart your server** after adding the secret

## Step 3: Register Webhooks via Shopify Admin (Manual Method)

### Option A: Via Shopify Partners Dashboard

1. **Go to Shopify Partners Dashboard**
   - Visit [https://partners.shopify.com/](https://partners.shopify.com/)
   - Log in to your account
   - Navigate to **"Apps"** → Select your app

2. **Configure Webhooks**
   - Go to **"App setup"** tab
   - Scroll down to **"Webhooks"** section
   - Click **"Create webhook"**

3. **Add Webhook for Products**
   - **Event**: Select `Product update` or `Product creation`
   - **Format**: `JSON`
   - **API version**: `2024-10` (or latest)
   - **URL**: `http://localhost:3000/api/webhooks/shopify`
   - Click **"Save webhook"**

4. **Add Webhook for Inventory**
   - **Event**: Select `Inventory level update`
   - **Format**: `JSON`
   - **API version**: `2024-10`
   - **URL**: `http://localhost:3000/api/webhooks/shopify`
   - Click **"Save webhook"**

### Option B: Via Shopify Admin (Store Owner)

1. **Go to your Shopify Admin**
   - Log in to your Shopify store
   - Go to **Settings** → **Notifications**

2. **Scroll to Webhooks**
   - Click **"Create webhook"**

3. **Configure Webhook**
   - **Event**: Select the event you want (e.g., "Product update")
   - **Format**: `JSON`
   - **URL**: Your webhook endpoint URL
   - Click **"Save webhook"**

## Step 4: Register Webhooks Programmatically (Recommended)

We'll create an API endpoint to automatically register webhooks when a store connects.

### Create Webhook Registration Endpoint

Create a new file or add to existing sync route:

```typescript
// app/api/platforms/shopify/register-webhooks/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { findPlatformById, getPlatformCredentials } from '@/lib/db/platforms';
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

    const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const webhookUrl = `${APP_URL}/api/webhooks/shopify`;

    const webhooks = [
      { topic: 'products/create', address: webhookUrl },
      { topic: 'products/update', address: webhookUrl },
      { topic: 'products/delete', address: webhookUrl },
      { topic: 'inventory_levels/update', address: webhookUrl },
      { topic: 'orders/create', address: webhookUrl },
      { topic: 'orders/updated', address: webhookUrl },
    ];

    const registeredWebhooks = [];

    for (const webhook of webhooks) {
      try {
        const webhookId = await shopify.createWebhook(webhook.topic, webhook.address);
        registeredWebhooks.push({ topic: webhook.topic, id: webhookId, status: 'success' });
        console.log(`Registered webhook: ${webhook.topic}`);
      } catch (error: any) {
        console.error(`Failed to register webhook ${webhook.topic}:`, error.message);
        registeredWebhooks.push({ topic: webhook.topic, status: 'failed', error: error.message });
      }
    }

    // Save webhook URL to platform
    platform.webhookUrl = webhookUrl;
    await platform.save();

    return NextResponse.json({
      success: true,
      message: 'Webhooks registered',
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
```

### Update Shopify Integration

Make sure the `createWebhook` method exists in `lib/integrations/shopify.ts`:

```typescript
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
    // If webhook already exists, try to get existing webhooks and update
    if (error.response?.status === 422) {
      throw new Error(`Webhook for ${topic} may already exist`);
    }
    throw new Error(`Shopify API Error: ${error.response?.data?.errors || error.message}`);
  }
}
```

## Step 5: Auto-Register Webhooks After Connection

Update the Shopify callback to automatically register webhooks:

```typescript
// In app/api/platforms/shopify/callback/route.ts
// After platform.save(), add:

// Register webhooks automatically
try {
  const shopify = new ShopifyIntegration(shopDomain, accessToken);
  const webhookUrl = `${APP_URL}/api/webhooks/shopify`;
  
  const webhooks = ['products/update', 'products/create', 'inventory_levels/update'];
  for (const topic of webhooks) {
    try {
      await shopify.createWebhook(topic, webhookUrl);
      console.log(`Registered webhook: ${topic}`);
    } catch (error) {
      console.warn(`Webhook ${topic} may already exist or failed:`, error);
    }
  }
  
  platform.webhookUrl = webhookUrl;
  await platform.save();
} catch (error) {
  console.error('Failed to register webhooks:', error);
  // Don't fail the connection if webhook registration fails
}
```

## Step 6: Testing Webhooks Locally

Shopify can't reach `localhost` directly. You need to expose your local server using a tunnel.

### Quick Start

**Option 1: Ngrok (Recommended)**
```bash
npm install -g ngrok
npm run dev  # Terminal 1
npm run tunnel:ngrok  # Terminal 2
```

**Option 2: LocalTunnel (No signup)**
```bash
npm run dev  # Terminal 1
npm run tunnel:localtunnel  # Terminal 2
```

**Option 3: Cloudflare Tunnel**
```bash
npm run dev  # Terminal 1
npm run tunnel:cloudflare  # Terminal 2
```

### 📖 Complete Guide

For detailed instructions, troubleshooting, and all tunnel options, see:
**[LOCALHOST_TUNNELING_GUIDE.md](./LOCALHOST_TUNNELING_GUIDE.md)**

The guide includes:
- Step-by-step instructions for each tunnel tool
- How to update environment variables
- Troubleshooting common issues
- Comparison of tunnel tools

### Test Webhook

1. **Make a change in Shopify:**
   - Update a product name or price
   - Change inventory quantity
   - Create a new product

2. **Check your server logs:**
   - You should see webhook requests in the console
   - Check for any errors

3. **Verify in database:**
   - Check if products were updated
   - Verify sync logs

## Step 7: Verify Webhook is Working

### Check Webhook Delivery Status

1. **In Shopify Admin:**
   - Go to **Settings** → **Notifications**
   - Find your webhook
   - Click to see delivery history
   - Check for successful deliveries (200 status)

2. **In Your Application:**
   - Check server logs for webhook requests
   - Verify products are being updated
   - Check sync logs in dashboard

### Common Webhook Events

Your application currently handles:
- ✅ `products/create` - New product created
- ✅ `products/update` - Product updated
- ✅ `inventory_levels/update` - Inventory changed

You can also add:
- `products/delete` - Product deleted
- `orders/create` - New order
- `orders/updated` - Order updated
- `orders/paid` - Order paid
- `orders/fulfilled` - Order fulfilled

## Step 8: Production Setup

### For Production Deployment:

1. **Update webhook URL** to your production domain:
   ```
   https://yourdomain.com/api/webhooks/shopify
   ```

2. **Set webhook secret** in production environment:
   ```env
   SHOPIFY_WEBHOOK_SECRET=your-production-secret
   ```

3. **Update NEXTAUTH_URL:**
   ```env
   NEXTAUTH_URL=https://yourdomain.com
   ```

4. **Re-register webhooks** with production URL

## Troubleshooting

### Problem: Webhooks not being received

**Solutions:**
- Verify webhook URL is publicly accessible (not localhost)
- Check webhook URL in Shopify admin matches exactly
- Ensure your server is running and accessible
- Check firewall/security settings
- Use ngrok for local testing

### Problem: "Invalid webhook signature"

**Solutions:**
- Verify `SHOPIFY_WEBHOOK_SECRET` matches in Shopify app settings
- Check that webhook secret is set in both `.env` and Shopify app
- Ensure secret is the same in both places

### Problem: Webhook returns 404

**Solutions:**
- Verify the route exists: `/api/webhooks/shopify`
- Check Next.js routing is correct
- Ensure server is running
- Verify URL doesn't have trailing slash

### Problem: Webhook times out

**Solutions:**
- Shopify requires response within 5 seconds
- Process webhook asynchronously if needed
- Return 200 immediately, process in background
- Optimize database queries

### Problem: Duplicate webhooks

**Solutions:**
- Check if webhook already exists before creating
- List existing webhooks first
- Delete old webhooks before creating new ones

## Best Practices

1. **Always verify webhook signatures** for security
2. **Return 200 quickly** - process data asynchronously if needed
3. **Handle idempotency** - webhooks may be sent multiple times
4. **Log webhook events** for debugging
5. **Handle errors gracefully** - don't crash on webhook errors
6. **Use webhook secret** in production
7. **Monitor webhook delivery** in Shopify admin
8. **Test thoroughly** before going to production

## Webhook Security

1. **Verify HMAC signature** - Always verify webhook authenticity
2. **Use HTTPS** - Never use HTTP in production
3. **Validate shop domain** - Ensure webhook is from expected store
4. **Rate limiting** - Implement rate limiting to prevent abuse
5. **Webhook secret** - Use strong, unique secrets

## Next Steps

After setting up webhooks:

1. ✅ Test webhook delivery
2. ✅ Monitor webhook logs
3. ✅ Verify real-time updates work
4. ✅ Set up error alerts
5. ✅ Document webhook events handled

## Quick Reference

**Webhook URL Format:**
```
{APP_URL}/api/webhooks/shopify
```

**Supported Events:**
- `products/create`
- `products/update`
- `products/delete`
- `inventory_levels/update`
- `orders/create`
- `orders/updated`

**Webhook Headers:**
- `x-shopify-hmac-sha256` - HMAC signature
- `x-shopify-topic` - Event type
- `x-shopify-shop-domain` - Store domain

---

**Need Help?**
- Check Shopify webhook documentation: https://shopify.dev/docs/apps/webhooks
- Review webhook delivery logs in Shopify admin
- Check server logs for detailed error messages

