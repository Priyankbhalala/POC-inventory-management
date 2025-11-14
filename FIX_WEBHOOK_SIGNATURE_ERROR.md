# Fix Webhook Signature Verification Error

## Problem

Getting `❌ Invalid webhook signature` errors when Shopify sends webhooks.

## Root Cause

The `SHOPIFY_WEBHOOK_SECRET` in your `.env` file doesn't match the webhook signing secret configured in Shopify.

## Quick Fix

### Step 1: Get Your Webhook Secret from Shopify

1. **Go to Shopify Partners Dashboard**
   - Visit: https://partners.shopify.com/
   - Log in to your account

2. **Select Your App**
   - Go to **"Apps"** → Select your app

3. **Get Webhook Secret**
   - Go to **"App setup"** tab
   - Scroll to **"Webhooks"** section
   - Find **"Webhook signing secret"**
   - Click **"Reveal"** or **"Copy"** to get the secret

### Step 2: Add to Your `.env` File

```env
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret-from-shopify
```

**Important:**
- Copy the secret exactly as shown (no extra spaces)
- Don't add quotes around it
- The secret is usually a long string of random characters

### Step 3: Restart Your Server

After updating `.env`, restart your Next.js server:

```bash
# Stop the server (Ctrl+C)
# Then restart
npm run dev
```

### Step 4: Test the Webhook

1. **Update a product** in Shopify Admin
2. **Check your server logs** - you should see:
   ```
   ✅ Webhook signature verified successfully
   ✅ Webhook processed successfully
   ```

## Alternative: Skip Verification (Not Recommended)

If you can't get the webhook secret right now, you can temporarily skip verification:

**Option 1: Remove the secret from `.env`**
```env
# Comment out or remove this line
# SHOPIFY_WEBHOOK_SECRET=...
```

**Option 2: Set to empty string**
```env
SHOPIFY_WEBHOOK_SECRET=
```

**⚠️ Warning:** This makes your webhook endpoint vulnerable to unauthorized requests. Only use for development/testing.

## Verify Your Secret is Correct

### Check 1: Secret Length

Shopify webhook secrets are typically:
- 32-64 characters long
- Random alphanumeric characters
- May include special characters

### Check 2: No Extra Spaces

Make sure there are no spaces before or after the secret:

```env
# ❌ Wrong
SHOPIFY_WEBHOOK_SECRET= your-secret-here 
SHOPIFY_WEBHOOK_SECRET="your-secret-here"

# ✅ Correct
SHOPIFY_WEBHOOK_SECRET=your-secret-here
```

### Check 3: Environment Variable is Loaded

Check your server logs when starting - you should see if the secret is loaded:

```bash
# If you see this in logs, secret is not set:
⚠️  SHOPIFY_WEBHOOK_SECRET not set - skipping webhook signature verification
```

## Debugging

### Check Server Logs

When a webhook fails, you'll now see detailed logs:

```
❌ Webhook signature verification failed
   Expected (first 20 chars): abc123...
   Received (first 20 chars): xyz789...
   Secret configured: Yes
   Secret length: 32
```

This helps identify if:
- Secret is set correctly
- Secret matches what Shopify is using
- There's a formatting issue

### Test Without Verification

1. **Temporarily remove secret** from `.env`
2. **Restart server**
3. **Test webhook** - should work (but insecure)
4. **If it works**, the issue is with the secret value
5. **If it still fails**, the issue is elsewhere

## Common Issues

### Issue 1: Secret Not Set

**Symptoms:**
- Logs show: `⚠️  SHOPIFY_WEBHOOK_SECRET not set`

**Solution:**
- Add `SHOPIFY_WEBHOOK_SECRET` to your `.env` file
- Restart server

### Issue 2: Secret Doesn't Match

**Symptoms:**
- Logs show: `❌ Webhook signature verification failed`
- Different expected vs received hashes

**Solution:**
- Get the correct secret from Shopify Partners Dashboard
- Make sure you're copying the **Webhook signing secret**, not the API secret
- Check for extra spaces or quotes

### Issue 3: Secret Changed

**Symptoms:**
- Webhooks worked before, now failing
- You recently regenerated the secret in Shopify

**Solution:**
- Update `.env` with the new secret
- Restart server

## Where to Find Webhook Secret

### Shopify Partners Dashboard

1. Go to: https://partners.shopify.com/
2. Navigate: **Apps** → **Your App** → **App setup**
3. Scroll to: **Webhooks** section
4. Find: **Webhook signing secret**
5. Click: **Reveal** or **Copy**

### Important Notes

- The **Webhook signing secret** is different from:
  - API Key
  - API Secret
  - OAuth secret
- Each app has its own webhook signing secret
- If you regenerate it, update your `.env` file

## Security Best Practices

1. ✅ **Always use webhook secret in production**
2. ✅ **Never commit `.env` to git**
3. ✅ **Use different secrets for dev/prod**
4. ✅ **Rotate secrets periodically**
5. ✅ **Keep secrets secure**

## Summary

**The fix is simple:**
1. Get webhook secret from Shopify Partners Dashboard
2. Add to `.env`: `SHOPIFY_WEBHOOK_SECRET=your-secret`
3. Restart server
4. Test webhook

The improved code now provides better error messages to help you debug signature issues!


