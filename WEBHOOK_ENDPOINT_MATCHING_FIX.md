# Fix Webhook Endpoint Matching Issue

## Problem

The webhook endpoint URL doesn't match the actual route, causing 404 errors.

## Solution

I've improved the webhook registration to:
1. ✅ Normalize URLs (remove trailing slashes)
2. ✅ Validate URL format
3. ✅ Add detailed logging
4. ✅ Create test endpoints for verification

## Quick Fix Steps

### Step 1: Verify Your Environment Variables

Check your `.env` file has the correct URL:

```env
# For production/Supabase hosting
NEXTAUTH_URL=https://njahnmnlqvftwfpfrscs.supabase.co

# For local development with tunnel
TUNNEL_URL=https://your-tunnel.ngrok.io
```

**Important:** 
- Remove trailing slashes from URLs
- Use `https://` (not `http://`) for production
- Don't include `/api/webhooks/shopify` in the base URL

### Step 2: Verify Endpoint Exists

Test the endpoint directly:

```bash
# Test Shopify webhook endpoint
curl https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify

# Should return:
# {"status":"ok","message":"Webhook endpoint is accessible",...}
```

### Step 3: Check Endpoint Verification

Visit or call:
```
GET /api/webhooks/verify
```

This will show you:
- All configured webhook endpoints
- The base URL being used
- Environment variables status

### Step 4: Re-register Webhooks

Call the registration endpoint:

```bash
POST /api/platforms/shopify/register-webhooks
{
  "platformId": "your-platform-id",
  "userId": "default-user"
}
```

The code will now:
- ✅ Show the exact URL being registered in logs
- ✅ Validate the URL format
- ✅ Remove trailing slashes automatically
- ✅ Delete old webhooks with wrong URLs

## Expected Webhook URL Format

**Correct:**
```
https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify
```

**Wrong (common mistakes):**
```
❌ https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopit
❌ https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify/
❌ https://njahnmnlqvftwfpfrscs.supabase.co//api/webhooks/shopify
❌ http://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify (should be https)
```

## Debugging

### Check Server Logs

When registering webhooks, you should see:

```
🔗 Registering webhooks with URL: https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify
📋 Environment check: {
  TUNNEL_URL: 'not set',
  NEXTAUTH_URL: 'https://njahnmnlqvftwfpfrscs.supabase.co',
  APP_URL: 'https://njahnmnlqvftwfpfrscs.supabase.co',
  webhookUrl: 'https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify'
}
✅ Registered webhook: products/update → https://njahnmnlqvftwfpfrscs.supabase.co/api/webhooks/shopify
```

### Test Endpoints

1. **Health Check:**
   ```bash
   curl https://your-domain.com/api/webhooks/shopify
   ```

2. **Verification Endpoint:**
   ```bash
   curl https://your-domain.com/api/webhooks/verify
   ```

3. **Test Endpoint:**
   ```bash
   curl https://your-domain.com/api/webhooks/shopify/test
   ```

## Common Issues

### Issue 1: URL Has Trailing Slash

**Problem:**
```env
NEXTAUTH_URL=https://njahnmnlqvftwfpfrscs.supabase.co/
```

**Solution:**
The code now automatically removes trailing slashes, but it's better to set it correctly:
```env
NEXTAUTH_URL=https://njahnmnlqvftwfpfrscs.supabase.co
```

### Issue 2: Wrong Path

**Problem:**
Webhook registered with `/api/webhooks/shopit` instead of `/api/webhooks/shopify`

**Solution:**
The code now automatically:
- Finds webhooks with wrong paths
- Deletes them
- Registers new ones with correct path

### Issue 3: Route Not Found

**Problem:**
Getting 404 even with correct URL

**Solution:**
1. Verify the route file exists: `app/api/webhooks/shopify/route.ts`
2. Check Next.js is running: `npm run dev`
3. Verify deployment if using Supabase hosting
4. Check route exports `GET` and `POST` functions

## Route Structure

Your webhook routes should be:

```
app/
  api/
    webhooks/
      shopify/
        route.ts          ← Main webhook endpoint
        test/
          route.ts        ← Test endpoint
      supabase/
        route.ts          ← Supabase webhook endpoint
      verify/
        route.ts          ← Verification endpoint
```

## Next Steps

1. ✅ Set correct `NEXTAUTH_URL` in `.env`
2. ✅ Test endpoint: `curl https://your-domain.com/api/webhooks/shopify`
3. ✅ Re-register webhooks via API
4. ✅ Check server logs for registration details
5. ✅ Update a product in Shopify to test

## Still Having Issues?

1. **Check endpoint verification:**
   ```
   GET /api/webhooks/verify
   ```

2. **Check server logs** for detailed webhook registration info

3. **Verify route file exists** at `app/api/webhooks/shopify/route.ts`

4. **Test locally first:**
   ```bash
   npm run dev
   curl http://localhost:3000/api/webhooks/shopify
   ```


