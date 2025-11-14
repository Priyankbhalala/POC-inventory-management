# eBay OAuth Troubleshooting Guide

## Common Errors

### Error 1: "unauthorized_client" - "The OAuth client was not found"

This error typically occurs when there's a mismatch between your eBay app configuration and your environment variables.

### Error 2: "temporarily_unavailable" - "The authorization server is currently unable to handle the request"

This error (HTTP 500) indicates that eBay's authorization server is temporarily unavailable. This is usually a temporary issue on eBay's side.

## Common Causes & Solutions

### 1. **Incorrect App ID (Client ID)**

**Problem**: The `EBAY_APP_ID` in your `.env` file doesn't match your eBay app.

**Solution**:
1. Go to [eBay Developer Portal](https://developer.ebay.com/)
2. Navigate to your app
3. Copy the **App ID (Client ID)** exactly as shown
4. Update your `.env` file:
   ```env
   EBAY_APP_ID=YourAppId-Prod-12345678-abcdef12
   ```
5. **Important**: Make sure there are no extra spaces or quotes

### 2. **Redirect URI Mismatch**

**Problem**: The redirect URI in your code doesn't match what's configured in eBay Developer Portal.

**Solution**:

eBay supports two types of redirect URIs:

#### Option A: Full URL (Default)
1. Check your current redirect URI in the code:
   - It should be: `{NEXTAUTH_URL}/api/platforms/ebay/callback`
   - Example: `http://localhost:3000/api/platforms/ebay/callback` (for local)
   - Example: `https://yourdomain.com/api/platforms/ebay/callback` (for production)

2. In eBay Developer Portal:
   - Go to your app settings
   - Find "Redirect URIs" or "OAuth Redirect URIs"
   - Add/update the redirect URI to match exactly (including http/https, port, and path)

3. **Important**: 
   - The redirect URI must match **exactly** (case-sensitive)
   - For local development: `http://localhost:3000/api/platforms/ebay/callback`
   - For production: `https://yourdomain.com/api/platforms/ebay/callback`

#### Option B: RuName (Redirect URI Name)
If your eBay app uses a RuName instead of a full URL:

1. Find your RuName in eBay Developer Portal:
   - Go to your app settings
   - Look for "RuName" or "Redirect URI Name"
   - It will look like: `priyank_bhalala-priyankb-propel-pdwmluzm`

2. Add to your `.env` file:
   ```env
   EBAY_RUNAME=priyank_bhalala-priyankb-propel-pdwmluzm
   ```

3. **Important**: 
   - If `EBAY_RUNAME` is set, it will be used instead of the full URL
   - The RuName must match exactly what's configured in eBay Developer Portal
   - Make sure the RuName is configured for the correct environment (sandbox/production)

### 3. **Environment Mismatch (Sandbox vs Production)**

**Problem**: You're using sandbox credentials but trying to connect to production, or vice versa.

**Solution**:
1. Check your `.env` file:
   ```env
   EBAY_ENV=sandbox  # or 'production'
   ```

2. Make sure:
   - If `EBAY_ENV=sandbox`, use **Sandbox** credentials from eBay Developer Portal
   - If `EBAY_ENV=production`, use **Production** credentials from eBay Developer Portal

3. In eBay Developer Portal:
   - Sandbox apps are separate from Production apps
   - Make sure you're copying credentials from the correct environment

### 4. **Missing or Incorrect Cert ID**

**Problem**: The `EBAY_CERT_ID` is missing or incorrect.

**Solution**:
1. In eBay Developer Portal, find your **Cert ID (Client Secret)**
2. Update your `.env` file:
   ```env
   EBAY_CERT_ID=Prod-12345678-abcdef12-1234-5678-abcd-ef1234567890
   ```
3. Make sure there are no extra spaces

### 5. **App Not Properly Configured in eBay Developer Portal**

**Problem**: The app might not be fully set up or activated.

**Solution**:
1. Go to [eBay Developer Portal](https://developer.ebay.com/)
2. Check that your app:
   - Is in "Active" status
   - Has OAuth enabled
   - Has the correct scopes configured:
     - `https://api.ebay.com/oauth/api_scope/sell.inventory`
     - `https://api.ebay.com/oauth/api_scope/sell.fulfillment`

### 6. **Environment Variables Not Loaded**

**Problem**: Your `.env` file exists but Next.js isn't reading it.

**Solution**:
1. Make sure `.env` is in the **root directory** (same folder as `package.json`)
2. Restart your Next.js development server after changing `.env`
3. Check that variables are loaded:
   ```bash
   # In your terminal, check if variables are set
   echo $EBAY_APP_ID
   ```

## Step-by-Step Verification Checklist

1. ✅ **Check `.env` file exists** in root directory
2. ✅ **Verify credentials format** (no quotes, no spaces):
   ```env
   EBAY_APP_ID=YourAppId-Prod-12345678-abcdef12
   EBAY_CERT_ID=Prod-12345678-abcdef12-1234-5678-abcd-ef1234567890
   EBAY_ENV=sandbox
   NEXTAUTH_URL=http://localhost:3000
   ```
3. ✅ **Restart Next.js server** after changing `.env`
4. ✅ **Verify redirect URI** in eBay Developer Portal matches:
   - `{NEXTAUTH_URL}/api/platforms/ebay/callback`
5. ✅ **Check environment match**:
   - Sandbox app → `EBAY_ENV=sandbox`
   - Production app → `EBAY_ENV=production`
6. ✅ **Verify app status** in eBay Developer Portal is "Active"
7. ✅ **Check scopes** are enabled in eBay Developer Portal

## Testing Your Configuration

1. **Check server logs** when clicking "Connect eBay":
   - You should see: `🔐 eBay OAuth Configuration:`
   - Check the logged App ID, Redirect URI, and Environment

2. **Check browser console** for any errors

3. **Check network tab** in browser DevTools:
   - Look at the redirect to eBay
   - Check the URL parameters

## Error: "temporarily_unavailable" (HTTP 500)

### What This Means

This error indicates that eBay's authorization server is temporarily unable to process your request. This is typically **not a problem with your configuration** but rather a temporary issue on eBay's side.

### Common Causes

1. **eBay Server Maintenance**: eBay may be performing maintenance on their OAuth servers
2. **High Traffic**: eBay's servers may be experiencing high load
3. **Temporary Outage**: Brief service interruption on eBay's end

### Solutions

1. **Wait and Retry** (Most Common Solution):
   - Wait 5-10 minutes
   - Try connecting again
   - This error is usually transient

2. **Check eBay Developer Status**:
   - Visit [eBay Developer Forums](https://community.ebay.com/t5/eBay-APIs-Talk-to-your-fellow/bd-p/ebay-apis-talk-to-your-fellow)
   - Check for any service announcements
   - Look for other developers reporting similar issues

3. **Verify Your Request Format**:
   - Make sure your scopes are correct:
     - `https://api.ebay.com/oauth/api_scope/sell.inventory`
     - `https://api.ebay.com/oauth/api_scope/sell.fulfillment`
   - Ensure redirect URI matches exactly

4. **Try Different Environment**:
   - If using sandbox, try production (or vice versa) to see if it's environment-specific
   - Make sure you're using the correct credentials for the environment

5. **Check Server Logs**:
   - Look at your server console for detailed error information
   - The logs will show the exact request being made

### When to Contact Support

- If the error persists for more than 30 minutes
- If you see this error consistently over multiple days
- If you've verified all configuration is correct

### Prevention

- Implement retry logic in your application
- Add exponential backoff for retries
- Show user-friendly messages when this error occurs

---

## Getting Help

If you've verified all the above and still get the error:

1. **Check server logs** for detailed error messages
2. **Verify in eBay Developer Portal**:
   - App ID matches exactly
   - Redirect URI matches exactly
   - App is active
   - Correct environment (sandbox/production)
3. **Try creating a new app** in eBay Developer Portal if the current one seems misconfigured

## Example `.env` Configuration

```env
# eBay OAuth Configuration
EBAY_APP_ID=YourAppId-Prod-12345678-abcdef12
EBAY_CERT_ID=Prod-12345678-abcdef12-1234-5678-abcd-ef1234567890
EBAY_ENV=sandbox
NEXTAUTH_URL=http://localhost:3000
```

**Note**: Replace with your actual credentials from eBay Developer Portal.

