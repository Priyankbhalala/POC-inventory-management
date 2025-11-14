# Environment Variables Reference

This document lists all environment variables used in the inventory management platform.

## Required Environment Variables

Create a `.env` file in the root directory with the following variables:

### Supabase Connection
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```
- **Required**: Yes (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY)
- **Description**: Supabase project credentials
  - `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase project URL
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public anon key (safe for client-side)
  - `SUPABASE_SERVICE_ROLE_KEY`: Service role key (server-side only, optional)
- **Get from**: Supabase Dashboard → Settings → API
- **Used in**: `lib/supabase.ts`

### Encryption Key
```env
ENCRYPTION_KEY=your-32-byte-encryption-key-here
```
- **Required**: Yes
- **Description**: 32-byte key for AES-256-GCM encryption of platform credentials
- **Generate**: Run `npm run generate-key` or use: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- **Used in**: `lib/encryption.ts`

### Application URL
```env
NEXTAUTH_URL=http://localhost:3000
```
- **Required**: Yes (for OAuth callbacks)
- **Description**: Base URL of your application
- **Default**: `http://localhost:3000`
- **Used in**: 
  - `app/api/platforms/shopify/oauth/route.ts`
  - `app/api/platforms/shopify/callback/route.ts`
  - `app/api/platforms/ebay/oauth/route.ts`
  - `app/api/platforms/ebay/callback/route.ts`

### Tunnel URL (Optional - for Local Development)
```env
TUNNEL_URL=https://abc123.ngrok-free.app
```
- **Required**: No (optional, for local development with tunnels)
- **Description**: Public tunnel URL when using ngrok, localtunnel, or cloudflare for local development
- **Default**: Not set (falls back to `NEXTAUTH_URL`)
- **Used in**: 
  - `app/api/platforms/shopify/register-webhooks/route.ts`
- **Note**: When set, takes priority over `NEXTAUTH_URL` for webhook registration. See [LOCALHOST_TUNNELING_GUIDE.md](./LOCALHOST_TUNNELING_GUIDE.md) for details.

## Shopify Integration

### Shopify API Key
```env
SHOPIFY_API_KEY=your-shopify-api-key
```
- **Required**: Yes (for Shopify OAuth)
- **Description**: Shopify app API key from Partners dashboard
- **Used in**: 
  - `app/api/platforms/shopify/oauth/route.ts`
  - `app/api/platforms/shopify/callback/route.ts`

### Shopify API Secret
```env
SHOPIFY_API_SECRET=your-shopify-api-secret
```
- **Required**: Yes (for Shopify OAuth)
- **Description**: Shopify app API secret from Partners dashboard
- **Used in**: 
  - `app/api/platforms/shopify/oauth/route.ts`
  - `app/api/platforms/shopify/callback/route.ts`

### Shopify Webhook Secret (Recommended)
```env
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret
```
- **Required**: No (optional, but recommended for security)
- **Description**: Secret for verifying Shopify webhook signatures. Prevents unauthorized webhook requests.
- **Default**: Empty string (webhook verification skipped if not set)
- **Get from**: Shopify Partners Dashboard → Your App → App Setup → Webhooks → Webhook signing secret
- **Used in**: `app/api/webhooks/shopify/route.ts`
- **Note**: Without this, your webhook endpoint is vulnerable to unauthorized requests. Always set this in production.

### Supabase Webhook Secret (Optional)
```env
SUPABASE_WEBHOOK_SECRET=your-webhook-secret
```
- **Required**: No (optional, for Supabase database webhook verification)
- **Description**: Secret for verifying Supabase database webhook signatures
- **Default**: Empty string (webhook verification skipped if not set)
- **Generate**: Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- **Used in**: `app/api/webhooks/supabase/route.ts`
- **Note**: Only needed if you're using Supabase database webhooks. See [SUPABASE_DATABASE_WEBHOOKS_SETUP.md](./SUPABASE_DATABASE_WEBHOOKS_SETUP.md) for setup.

## eBay Integration

### eBay App ID
```env
EBAY_APP_ID=your-ebay-app-id
```
- **Required**: Yes (for eBay OAuth)
- **Description**: eBay application ID from Developer Portal
- **Used in**: 
  - `app/api/platforms/ebay/oauth/route.ts`
  - `app/api/platforms/ebay/callback/route.ts`

### eBay Dev ID
```env
EBAY_DEV_ID=your-ebay-dev-id
```
- **Required**: Yes (for eBay OAuth)
- **Description**: eBay developer ID from Developer Portal
- **Used in**: `next.config.js` (exposed to client if needed)

### eBay Cert ID
```env
EBAY_CERT_ID=your-ebay-cert-id
```
- **Required**: Yes (for eBay OAuth)
- **Description**: eBay certificate ID from Developer Portal
- **Used in**: 
  - `app/api/platforms/ebay/oauth/route.ts`
  - `app/api/platforms/ebay/callback/route.ts`

### eBay Environment
```env
EBAY_ENV=sandbox
```
- **Required**: No
- **Description**: eBay API environment (`sandbox` or `production`)
- **Default**: `sandbox`
- **Used in**: 
  - `app/api/platforms/ebay/oauth/route.ts`
  - `app/api/platforms/ebay/callback/route.ts`

### eBay RuName (Redirect URI Name)
```env
EBAY_RUNAME=priyank_bhalala-priyankb-propel-pdwmluzm
```
- **Required**: No
- **Description**: eBay RuName (Redirect URI Name) if your app uses RuName instead of full URL
- **Note**: If set, this will be used instead of the full URL redirect URI
- **Used in**: 
  - `app/api/platforms/ebay/oauth/route.ts`
  - `app/api/platforms/ebay/callback/route.ts`

## WooCommerce Integration

**Note**: WooCommerce does not require environment variables. Users provide their API credentials (Consumer Key and Consumer Secret) directly through the UI when connecting their store.

## Complete .env File Example

```env
# Supabase Connection
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Encryption Key (32-byte hex string)
ENCRYPTION_KEY=abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890

# Application URL
NEXTAUTH_URL=http://localhost:3000

# Tunnel URL (for local development with webhooks)
TUNNEL_URL=https://your-tunnel.ngrok.io

# Shopify OAuth & Webhooks
SHOPIFY_API_KEY=your-shopify-api-key-here
SHOPIFY_API_SECRET=your-shopify-api-secret-here
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret-here

# Supabase Database Webhooks (optional)
SUPABASE_WEBHOOK_SECRET=your-supabase-webhook-secret-here

# eBay OAuth
EBAY_APP_ID=YourAppId-Prod-12345678-abcdef12
EBAY_DEV_ID=12345678901234567890123456789012
EBAY_CERT_ID=Prod-12345678-abcdef12-1234-5678-abcd-ef1234567890
EBAY_ENV=sandbox
```

## Environment-Specific Files

You can create environment-specific files:
- `.env.local` - Local development overrides (gitignored)
- `.env.development` - Development environment
- `.env.production` - Production environment

## Security Notes

1. **Never commit `.env` files** to version control
2. **Generate a unique encryption key** for each environment
3. **Use strong, random values** for all secrets
4. **Rotate credentials** periodically
5. **Use different credentials** for development and production

## How to Get API Credentials

### Shopify
1. Go to https://partners.shopify.com/
2. Create a new app
3. Copy API Key and API Secret from app settings
4. Set redirect URL: `{NEXTAUTH_URL}/api/platforms/shopify/callback`

### eBay
1. Go to https://developer.ebay.com/
2. Create a new application
3. Copy App ID, Dev ID, and Cert ID
4. Set redirect URI: `{NEXTAUTH_URL}/api/platforms/ebay/callback`

### WooCommerce
- No environment variables needed
- Users provide credentials through the UI

## Validation

The application will check for required environment variables and show errors if they're missing:
- Supabase connection will fail if `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` is invalid
- OAuth flows will fail if API credentials are missing
- Encryption will fail if `ENCRYPTION_KEY` is not set
- Webhook verification will be skipped if `SHOPIFY_WEBHOOK_SECRET` is not set (not recommended for production)

