# Fixing 503 Service Unavailable Webhook Error

## Problem

Your Shopify webhook is returning a **503 Service Unavailable** error. This means Shopify cannot reach your webhook endpoint.

## Common Causes

1. **Local server is not running**
2. **Tunnel service (loca.lt) is down or expired**
3. **Endpoint is crashing before responding**
4. **Network/firewall blocking the connection**

## Quick Fixes

### Fix 1: Verify Your Server is Running

1. **Check if your Next.js server is running:**
   ```bash
   # Should see: "Ready on http://localhost:3000"
   npm run dev
   ```

2. **Test the endpoint locally:**
   ```bash
   curl http://localhost:3000/api/webhooks/shopify
   ```
   Should return: `{"status":"ok","message":"Webhook endpoint is accessible"}`

### Fix 2: Check Your Tunnel Service

Since you're using `loca.lt` (localtunnel), verify:

1. **Is the tunnel still active?**
   - Localtunnel URLs expire when the process stops
   - Check if your tunnel process is still running

2. **Restart your tunnel:**
   ```bash
   # If using localtunnel
   npx localtunnel --port 3000
   
   # Or if using ngrok
   ngrok http 3000
   ```

3. **Update webhook URL in Shopify:**
   - Get the new tunnel URL
   - Update webhook URL in Shopify Admin → Settings → Notifications → Webhooks

### Fix 3: Verify Endpoint is Accessible

1. **Test the health check endpoint:**
   ```bash
   curl https://eleven-women-knock.loca.lt/api/webhooks/shopify
   ```
   
   Should return:
   ```json
   {
     "status": "ok",
     "message": "Webhook endpoint is accessible",
     "timestamp": "2025-11-13T14:53:00.000Z"
   }
   ```

2. **If you get 503:**
   - Your tunnel is not working
   - Your server is not running
   - The endpoint is not accessible

### Fix 4: Check Server Logs

Look for errors in your server console:

```bash
# Common errors to look for:
- "Cannot find module"
- "Database connection failed"
- "Supabase not configured"
- "Port 3000 already in use"
```

## Step-by-Step Troubleshooting

### Step 1: Start Your Server

```bash
# Make sure you're in the project directory
cd /path/to/your/project

# Start the development server
npm run dev
```

**Expected output:**
```
▲ Next.js 14.x.x
- Local:        http://localhost:3000
- Ready in 2.5s
```

### Step 2: Start Your Tunnel

**Option A: Using Localtunnel**
```bash
npx localtunnel --port 3000
```

**Option B: Using ngrok (More Reliable)**
```bash
# Install ngrok first: https://ngrok.com/download
ngrok http 3000
```

**Copy the HTTPS URL** (e.g., `https://abc123.ngrok-free.app`)

### Step 3: Update Environment Variables

Add to your `.env` file:
```env
TUNNEL_URL=https://your-new-tunnel-url.ngrok-free.app
```

### Step 4: Restart Your Server

```bash
# Stop the server (Ctrl+C)
# Then restart
npm run dev
```

### Step 5: Re-register Webhooks

Update the webhook URL in Shopify:

**Option A: Via API (Recommended)**
```bash
POST /api/platforms/shopify/register-webhooks
{
  "platformId": "your-platform-id",
  "userId": "default-user"
}
```

**Option B: Via Shopify Admin**
1. Go to Shopify Admin → Settings → Notifications
2. Find your webhook
3. Click "Edit"
4. Update URL to: `https://your-tunnel-url/api/webhooks/shopify`
5. Click "Save"

### Step 6: Test the Webhook

1. **Update a product** in Shopify Admin
2. **Check your server logs** - you should see:
   ```
   📥 Webhook received - starting processing...
   📦 Webhook body received (2740 bytes), topic: products/update, shop: wrnnxu-f0.myshopify.com
   ✅ Webhook processed successfully
   ```

3. **Check Shopify webhook logs:**
   - Go to Shopify Admin → Settings → Notifications → Webhooks
   - Click on the webhook
   - Should see "Success" status (green)

## Alternative: Use ngrok Instead of Localtunnel

**Why ngrok is better:**
- More reliable
- Better error messages
- Free tier available
- Better documentation

**Setup ngrok:**

1. **Download ngrok:**
   - Visit: https://ngrok.com/download
   - Download for your OS
   - Extract and add to PATH

2. **Start ngrok:**
   ```bash
   ngrok http 3000
   ```

3. **Copy the HTTPS URL:**
   ```
   Forwarding: https://abc123.ngrok-free.app -> http://localhost:3000
   ```

4. **Update `.env`:**
   ```env
   TUNNEL_URL=https://abc123.ngrok-free.app
   ```

5. **Re-register webhooks** with the new URL

## Verify Everything is Working

### Test 1: Health Check
```bash
curl https://your-tunnel-url/api/webhooks/shopify
```
Should return: `{"status":"ok",...}`

### Test 2: Update a Product
1. Update a product in Shopify
2. Check server logs for webhook processing
3. Check Shopify webhook logs for success

### Test 3: Check Database
1. Update a product in Shopify
2. Check your Supabase database
3. Product should be updated immediately

## Still Getting 503?

### Check These:

1. **Is your server actually running?**
   ```bash
   # Check if port 3000 is in use
   netstat -an | grep 3000
   # or
   lsof -i :3000
   ```

2. **Is your tunnel actually forwarding?**
   - Visit the tunnel URL in your browser
   - Should see your Next.js app

3. **Are there any errors in server logs?**
   - Look for red error messages
   - Check for database connection issues

4. **Is the route file correct?**
   - File should be at: `app/api/webhooks/shopify/route.ts`
   - Should export `POST` function

5. **Check Next.js build:**
   ```bash
   npm run build
   ```
   Should complete without errors

## Production Deployment

For production, you don't need a tunnel:

1. **Deploy to Vercel/Netlify/etc.**
2. **Update `NEXTAUTH_URL` in `.env`:**
   ```env
   NEXTAUTH_URL=https://your-production-domain.com
   ```
3. **Re-register webhooks** with production URL
4. **Remove `TUNNEL_URL`** from production `.env`

## Need More Help?

- Check server logs for specific error messages
- Verify Supabase connection is working
- Test the endpoint manually with curl
- Check Shopify webhook delivery logs for more details

