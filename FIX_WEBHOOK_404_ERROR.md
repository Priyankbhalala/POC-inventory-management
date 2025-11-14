# Fix Webhook 404 Error - Quick Guide

## Problem

Your Shopify webhook is getting a **404 Not Found** error because the URL path is incorrect.

**Current (Wrong) URL:**
```
https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopit
```

**Correct URL:**
```
https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify
```

Notice: `shopit` → `shopify`

## Quick Fix

### Option 1: Update Webhook URL in Shopify Admin (Recommended)

1. **Go to Shopify Admin**
   - Visit: https://admin.shopify.com/store/wrnnxu-f0
   - Go to **Settings** → **Notifications**

2. **Find the Webhook**
   - Scroll to **"Webhooks"** section
   - Find the webhook with topic `products/update`
   - Click on it to view details

3. **Edit the Webhook**
   - Click **"Edit"** or the edit icon
   - Change the URL from:
     ```
     https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopit
     ```
     To:
     ```
     https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify
     ```
   - Click **"Save webhook"**

4. **Repeat for All Webhooks**
   - Update all webhooks that have the wrong URL:
     - `products/create`
     - `products/update`
     - `products/delete`
     - `inventory_levels/update`
     - `orders/create`
     - `orders/updated`

### Option 2: Delete and Re-register Webhooks

1. **Delete Old Webhooks in Shopify**
   - Go to Shopify Admin → Settings → Notifications → Webhooks
   - Delete all webhooks with the wrong URL

2. **Update Environment Variable**
   - Make sure your `.env` has:
     ```env
     NEXTAUTH_URL=https://njahnmnlqvftwfpfrscs.supabase.co
     ```

3. **Re-register Webhooks**
   - Use your dashboard to re-register webhooks
   - Or call the API:
     ```bash
     POST /api/platforms/shopify/register-webhooks
     {
       "platformId": "your-platform-id",
       "userId": "default-user"
     }
     ```

## Verify the Fix

### Step 1: Test the Endpoint

```bash
curl https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify
```

Should return:
```json
{
  "status": "ok",
  "message": "Webhook endpoint is accessible",
  "timestamp": "2025-11-13T15:15:00.000Z"
}
```

If you get 404, the endpoint might not be deployed correctly.

### Step 2: Update a Product in Shopify

1. Go to Shopify Admin → Products
2. Update any product (change price, inventory, etc.)
3. Check Shopify webhook logs - should show **Success** (green) instead of 404

### Step 3: Check Server Logs

You should see:
```
📥 Webhook received - starting processing...
📦 Webhook body received (2930 bytes), topic: products/update, shop: wrnnxu-f0.myshopify.com
✅ Webhook processed successfully
```

## Important Notes

1. **Domain is Correct**: Your Supabase domain `njahnmnlqvftwfpfrscs.supabase.co` is correct
2. **Path is Wrong**: The path `/api/webhooks/shopit` should be `/api/webhooks/shopify`
3. **Make Sure Endpoint Exists**: Verify that `/api/webhooks/shopify` route exists in your Next.js app

## If Still Getting 404 After Fix

### Check 1: Verify Endpoint is Deployed

Make sure your Next.js app is deployed and the route exists:
- File should be at: `app/api/webhooks/shopify/route.ts`
- Should export `POST` and `GET` functions

### Check 2: Check Supabase Deployment

If you're using Supabase hosting:
- Make sure your Next.js app is properly deployed
- Check Supabase project settings
- Verify the API routes are accessible

### Check 3: Test Locally First

1. **Start local server:**
   ```bash
   npm run dev
   ```

2. **Test endpoint:**
   ```bash
   curl http://localhost:3000/api/webhooks/shopify
   ```

3. **If local works, deploy to Supabase**

## Environment Variables

Make sure your `.env` file has:

```env
# Your Supabase domain
NEXTAUTH_URL=https://njahnmnlqvftwfpfrscs.supabase.co

# Optional: Tunnel URL (if using for local dev)
TUNNEL_URL=https://your-tunnel.ngrok.io

# Shopify Webhook Secret (recommended)
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret-here
```

## Summary

**The fix is simple:**
1. Change `/api/webhooks/shopit` → `/api/webhooks/shopify` in Shopify webhook settings
2. Or delete and re-register webhooks with correct URL
3. Test by updating a product in Shopify

The webhook should work immediately after fixing the URL path!

