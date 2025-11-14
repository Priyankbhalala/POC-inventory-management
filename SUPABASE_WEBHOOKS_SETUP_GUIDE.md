# Supabase Webhooks Setup Guide

This guide explains how to set up real-time syncing using Supabase Database Webhooks. When products are updated or deleted on Shopify, changes will immediately reflect in your platform.

## Overview

There are **two types of webhooks** in this system:

1. **Shopify Webhooks** → Your Platform (via API endpoint)
   - Shopify sends webhooks when products change
   - Your `/api/webhooks/shopify` endpoint receives them
   - Updates Supabase database immediately

2. **Supabase Database Webhooks** → External Services (optional)
   - Supabase can send webhooks when database changes
   - Useful for triggering external services or notifications

## Part 1: Shopify Webhooks (Real-time Product Sync)

### How It Works

```
Shopify Store → Webhook → Your API → Supabase Database → Your Platform (updated)
```

When you update/delete a product on Shopify:
1. Shopify sends a webhook to your endpoint
2. Your API updates Supabase database
3. Your platform reflects changes immediately

### Setup Steps

#### Step 1: Register Shopify Webhooks

After connecting your Shopify store, register webhooks:

**Option A: Automatic Registration (Recommended)**

1. Go to your dashboard
2. Click on your connected Shopify store
3. Click "Register Webhooks" button
4. This will automatically register all required webhooks

**Option B: Manual API Call**

```bash
POST /api/platforms/shopify/register-webhooks
{
  "platformId": "your-platform-id",
  "userId": "default-user"
}
```

#### Step 2: Configure Webhook URL

The webhook URL is automatically set to:
```
https://your-domain.com/api/webhooks/shopify
```

For local development with tunnel:
```
https://your-tunnel.ngrok.io/api/webhooks/shopify
```

#### Step 3: Verify Webhooks in Shopify

1. Go to Shopify Admin → Settings → Notifications
2. Scroll to "Webhooks"
3. You should see registered webhooks:
   - `products/create`
   - `products/update`
   - `products/delete`
   - `inventory_levels/update`
   - `orders/create`
   - `orders/updated`

### Webhook Events Handled

| Event | What Happens |
|-------|-------------|
| `products/create` | New product created in Supabase |
| `products/update` | Product updated in Supabase (price, inventory, name, etc.) |
| `products/delete` | Shopify mapping removed from product |
| `inventory_levels/update` | Inventory quantity updated immediately |
| `orders/create` | Order imported to Supabase |
| `orders/updated` | Order updated in Supabase |

### Testing Webhooks

1. **Update a product** in Shopify Admin
2. **Check your logs** - you should see:
   ```
   ✅ Webhook: Updated product: SKU-123 - Product Name (Qty: 50, Price: 29.99)
   ```
3. **Check your dashboard** - product should update immediately

## Part 2: Supabase Database Webhooks (Optional)

Supabase can send webhooks when data changes in your database. This is useful for:
- Triggering external services
- Sending notifications
- Syncing to other systems

### Setup Supabase Database Webhooks

#### Step 1: Go to Supabase Dashboard

1. Open your Supabase project
2. Go to **Database** → **Webhooks**
3. Click **"Create a new webhook"**

#### Step 2: Configure Webhook

**For Product Updates:**

- **Name**: `Product Updated`
- **Table**: `products`
- **Events**: `UPDATE`
- **HTTP Request**:
  - **Method**: `POST`
  - **URL**: `https://your-service.com/webhooks/products/updated`
  - **Headers**: 
    ```
    Authorization: Bearer YOUR_SECRET_TOKEN
    Content-Type: application/json
    ```
- **HTTP Request Body** (optional):
  ```json
  {
    "event": "product.updated",
    "product_id": "{{ $body.id }}",
    "central_sku": "{{ $body.central_sku }}",
    "master_quantity": "{{ $body.master_quantity }}"
  }
  ```

**For Product Creation:**

- **Name**: `Product Created`
- **Table**: `products`
- **Events**: `INSERT`
- **URL**: `https://your-service.com/webhooks/products/created`

**For Order Creation:**

- **Name**: `Order Created`
- **Table**: `orders`
- **Events**: `INSERT`
- **URL**: `https://your-service.com/webhooks/orders/created`

#### Step 3: Test Webhook

1. Update a product in your platform
2. Check your webhook endpoint logs
3. Verify the webhook was received

### Supabase Webhook Payload Example

When a product is updated, Supabase sends:

```json
{
  "type": "UPDATE",
  "table": "products",
  "schema": "public",
  "record": {
    "id": "uuid-here",
    "central_sku": "SKU-123",
    "product_name": "Updated Product Name",
    "master_quantity": 50,
    "master_price": 29.99,
    "updated_at": "2024-01-15T10:30:00Z"
  },
  "old_record": {
    "id": "uuid-here",
    "master_quantity": 45,
    "updated_at": "2024-01-15T10:25:00Z"
  }
}
```

## Environment Variables

Add these to your `.env` file:

```env
# Shopify Webhook Secret (for verifying webhook authenticity)
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret-from-shopify

# Application URL (for webhook registration)
NEXTAUTH_URL=https://your-domain.com

# Tunnel URL (for local development)
TUNNEL_URL=https://your-tunnel.ngrok.io

# Supabase (already configured)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### Getting Shopify Webhook Secret

1. Go to Shopify Partners Dashboard
2. Select your app
3. Go to **App setup** → **Webhooks**
4. Copy the **Webhook signing secret**
5. Add to `.env`:
   ```env
   SHOPIFY_WEBHOOK_SECRET=your-webhook-secret-here
   ```

## Real-Time Sync Flow

### Product Update Flow

```
1. User updates product in Shopify Admin
   ↓
2. Shopify sends webhook to /api/webhooks/shopify
   ↓
3. Webhook handler verifies signature
   ↓
4. Finds product in Supabase by SKU/mapping
   ↓
5. Updates product in Supabase database
   ↓
6. Changes immediately visible in your platform
```

### Product Delete Flow

```
1. User deletes product in Shopify Admin
   ↓
2. Shopify sends products/delete webhook
   ↓
3. Webhook handler removes Shopify mapping
   ↓
4. Product remains in database (if mapped to other platforms)
   ↓
5. Master quantity recalculated
```

## Troubleshooting

### Webhooks Not Working?

1. **Check webhook URL is accessible**
   - Test: `curl https://your-domain.com/api/webhooks/shopify`
   - Should return 400 (missing headers) not 404

2. **Verify webhook secret**
   - Check `SHOPIFY_WEBHOOK_SECRET` in `.env`
   - Must match Shopify's webhook signing secret

3. **Check Shopify webhook logs**
   - Go to Shopify Admin → Settings → Notifications → Webhooks
   - Click on a webhook to see delivery logs
   - Check for failed deliveries

4. **Check your server logs**
   - Look for webhook processing messages
   - Check for errors in console

### Webhook Signature Verification Failed

- Ensure `SHOPIFY_WEBHOOK_SECRET` is set correctly
- The secret must match what Shopify uses
- Check for typos or extra spaces in `.env`

### Products Not Updating

1. **Verify webhook is registered**
   - Check Shopify Admin → Webhooks
   - Should see your webhook URL listed

2. **Check webhook delivery**
   - Shopify shows delivery status
   - Green = successful, Red = failed

3. **Check database**
   - Verify product exists in Supabase
   - Check `updated_at` timestamp changed

## Security Best Practices

1. **Always verify webhook signatures**
   - Prevents unauthorized requests
   - Already implemented in code

2. **Use HTTPS for webhook URLs**
   - Required by Shopify
   - Use tunnel for local development

3. **Keep webhook secret secure**
   - Never commit to git
   - Use environment variables
   - Rotate if compromised

4. **Rate limiting** (optional)
   - Add rate limiting to webhook endpoint
   - Prevent abuse

## Monitoring

### Check Webhook Status

**In Shopify:**
- Admin → Settings → Notifications → Webhooks
- See delivery status and timestamps

**In Your App:**
- Check server logs for webhook processing
- Look for `✅ Webhook:` messages

**In Supabase:**
- Database → Webhooks → See delivery logs
- Check for failed deliveries

## Next Steps

1. ✅ Connect your Shopify store
2. ✅ Register webhooks (automatic or manual)
3. ✅ Test by updating a product in Shopify
4. ✅ Verify changes appear in your platform
5. ✅ Set up Supabase database webhooks (optional)

## Support

- **Shopify Webhook Issues**: Check Shopify Admin → Webhooks → Delivery logs
- **Supabase Webhook Issues**: Check Supabase Dashboard → Database → Webhooks
- **Code Issues**: Check server logs for error messages

