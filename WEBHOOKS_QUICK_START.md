# Webhooks Quick Start Guide

This guide will help you set up real-time product syncing between Shopify and your platform using webhooks.

## What Are Webhooks?

Webhooks allow Shopify to automatically notify your platform when products are created, updated, or deleted. This enables **real-time synchronization** without manual syncing.

## Setup Steps

### Step 1: Configure Environment Variables

Add to your `.env` file:

```env
# Shopify Webhook Secret (get from Shopify Partners Dashboard)
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret-here

# Application URL (for webhook registration)
NEXTAUTH_URL=https://your-domain.com

# Tunnel URL (for local development only)
TUNNEL_URL=https://your-tunnel.ngrok.io
```

**How to get Shopify Webhook Secret:**
1. Go to [Shopify Partners Dashboard](https://partners.shopify.com/)
2. Select your app
3. Go to **App setup** → **Webhooks**
4. Copy the **Webhook signing secret**

### Step 2: Connect Your Shopify Store

1. Go to your dashboard
2. Click **"Connect Shopify"**
3. Enter your store domain (e.g., `your-store.myshopify.com`)
4. Authorize the app in Shopify

### Step 3: Register Webhooks

After connecting your store, register webhooks:

**Option A: Automatic (Recommended)**
- The webhooks should be registered automatically when you connect your store
- Check your server logs for confirmation

**Option B: Manual API Call**
```bash
POST /api/platforms/shopify/register-webhooks
{
  "platformId": "your-platform-id",
  "userId": "default-user"
}
```

### Step 4: Verify Webhooks in Shopify

1. Go to **Shopify Admin** → **Settings** → **Notifications**
2. Scroll to **"Webhooks"**
3. You should see these webhooks registered:
   - ✅ `products/create`
   - ✅ `products/update`
   - ✅ `products/delete`
   - ✅ `inventory_levels/update`
   - ✅ `orders/create`
   - ✅ `orders/updated`

## How It Works

### Real-Time Product Updates

```
1. You update a product in Shopify Admin
   ↓
2. Shopify sends webhook to your API
   ↓
3. Your API updates Supabase database
   ↓
4. Changes appear immediately in your platform
```

### Supported Events

| Event | What Happens |
|-------|-------------|
| **products/create** | New product created in your database |
| **products/update** | Product updated (name, price, inventory, etc.) |
| **products/delete** | Shopify mapping removed (product stays if mapped elsewhere) |
| **inventory_levels/update** | Inventory quantity updated immediately |
| **orders/create** | New order imported |
| **orders/updated** | Order status updated |

## Testing Webhooks

### Test Product Update

1. **Update a product** in Shopify Admin:
   - Change the price
   - Change the inventory quantity
   - Update the product name

2. **Check your server logs** - you should see:
   ```
   ✅ Webhook: Updated product: SKU-123 - Product Name (Qty: 50, Price: 29.99)
   ```

3. **Check your dashboard** - the product should update immediately

### Test Product Creation

1. **Create a new product** in Shopify Admin
2. **Check your dashboard** - the product should appear automatically

### Test Product Deletion

1. **Delete a product** in Shopify Admin
2. **Check your dashboard** - the Shopify mapping should be removed
3. **Note**: The product stays in your database if it's mapped to other platforms

## Troubleshooting

### Webhooks Not Working?

1. **Check webhook URL is accessible**
   ```bash
   curl https://your-domain.com/api/webhooks/shopify
   ```
   Should return `400` (missing headers), not `404`

2. **Verify webhook secret**
   - Check `SHOPIFY_WEBHOOK_SECRET` in `.env`
   - Must match Shopify's webhook signing secret

3. **Check Shopify webhook logs**
   - Go to Shopify Admin → Settings → Notifications → Webhooks
   - Click on a webhook to see delivery logs
   - Green = successful, Red = failed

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

## Local Development

For local development, you need a tunnel to receive webhooks:

### Using ngrok

1. **Install ngrok**: https://ngrok.com/download

2. **Start your app**:
   ```bash
   npm run dev
   ```

3. **Start ngrok**:
   ```bash
   ngrok http 3000
   ```

4. **Copy the HTTPS URL** (e.g., `https://abc123.ngrok-free.app`)

5. **Add to `.env`**:
   ```env
   TUNNEL_URL=https://abc123.ngrok-free.app
   ```

6. **Register webhooks** - they will use the tunnel URL automatically

## Security Best Practices

1. ✅ **Always verify webhook signatures** (already implemented)
2. ✅ **Use HTTPS for webhook URLs** (required by Shopify)
3. ✅ **Keep webhook secret secure** (never commit to git)
4. ✅ **Rotate secrets periodically**

## Monitoring

### Check Webhook Status

**In Shopify:**
- Admin → Settings → Notifications → Webhooks
- See delivery status and timestamps

**In Your App:**
- Check server logs for webhook processing
- Look for `✅ Webhook:` messages

## Next Steps

1. ✅ Connect your Shopify store
2. ✅ Register webhooks
3. ✅ Test by updating a product
4. ✅ Verify changes appear immediately
5. ✅ Monitor webhook delivery in Shopify

## Support

- **Shopify Webhook Issues**: Check Shopify Admin → Webhooks → Delivery logs
- **Code Issues**: Check server logs for error messages
- **Setup Help**: See [SUPABASE_WEBHOOKS_SETUP_GUIDE.md](./SUPABASE_WEBHOOKS_SETUP_GUIDE.md) for detailed instructions


