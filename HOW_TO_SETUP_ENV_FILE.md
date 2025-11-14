# How to Set Up .env File - Complete Guide

This guide will walk you through creating and configuring your `.env` file step by step.

## Step 1: Create .env File

### Option A: Copy from Example (Recommended)

1. **Check if `.env.example` exists:**
   ```bash
   ls .env.example
   ```

2. **If it exists, copy it:**
   ```bash
   cp .env.example .env
   ```

### Option B: Create Manually

1. **Create a new file** named `.env` in the root directory
2. **Make sure it's in the same folder as `package.json`**

## Step 2: Add Required Environment Variables

Open the `.env` file in a text editor and add the following:

### Basic Configuration (Required)

```env
# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/inventory-management

# Encryption Key (32-byte hex string)
ENCRYPTION_KEY=your-encryption-key-here

# Application URL
NEXTAUTH_URL=http://localhost:3000
```

### Shopify Configuration (Required for Shopify)

```env
# Shopify OAuth
SHOPIFY_API_KEY=your-shopify-api-key
SHOPIFY_API_SECRET=your-shopify-api-secret

# Shopify Webhook Secret (Optional)
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret
```

### eBay Configuration (Required for eBay)

```env
# eBay OAuth
EBAY_APP_ID=your-ebay-app-id
EBAY_DEV_ID=your-ebay-dev-id
EBAY_CERT_ID=your-ebay-cert-id
EBAY_ENV=sandbox
```

## Step 3: Generate Encryption Key

### Method 1: Using npm script (Easiest)

```bash
npm run generate-key
```

This will output a key like:
```
🔐 Generated Encryption Key:
==================================================
abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890
==================================================

Add this to your .env file as:
ENCRYPTION_KEY=abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890
```

### Method 2: Using Node.js

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Method 3: Using PowerShell (Windows)

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Copy the generated key** and add it to your `.env` file.

## Step 4: Configure MongoDB

### Option A: Local MongoDB

```env
MONGODB_URI=mongodb://localhost:27017/inventory-management
```

### Option B: MongoDB Atlas (Cloud)

```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/inventory-management
```

**To get MongoDB Atlas URI:**
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free cluster
3. Click "Connect" → "Connect your application"
4. Copy the connection string
5. Replace `<password>` with your password

## Step 5: Get Shopify API Credentials

### Step-by-Step:

1. **Go to Shopify Partners:**
   - Visit: https://partners.shopify.com/
   - Log in or create account

2. **Create an App:**
   - Click "Apps" → "Create app"
   - Choose "Create app manually"
   - Name: `Inventory Management Platform`

3. **Get API Credentials:**
   - Go to "API credentials" tab
   - Copy:
     - **API key** (Client ID)
     - **API secret key** (Client Secret)

4. **Add to .env:**
   ```env
   SHOPIFY_API_KEY=paste-api-key-here
   SHOPIFY_API_SECRET=paste-api-secret-here
   ```

5. **Configure Redirect URL:**
   - Go to "App setup" tab
   - Under "Allowed redirection URL(s)":
     - Add: `http://localhost:3000/api/platforms/shopify/callback`

## Step 6: Get eBay API Credentials (Optional)

### Step-by-Step:

1. **Go to eBay Developers:**
   - Visit: https://developer.ebay.com/
   - Log in or create account

2. **Create Application:**
   - Go to "My Account" → "Developer Keys"
   - Click "Create an App Key"
   - Fill in application details

3. **Get Credentials:**
   - Copy:
     - **App ID (Client ID)**
     - **Dev ID**
     - **Cert ID (Client Secret)**

4. **Add to .env:**
   ```env
   EBAY_APP_ID=paste-app-id-here
   EBAY_DEV_ID=paste-dev-id-here
   EBAY_CERT_ID=paste-cert-id-here
   EBAY_ENV=sandbox
   ```

## Step 7: Complete .env File Example

Here's a complete example of what your `.env` file should look like:

```env
# ============================================
# MongoDB Connection
# ============================================
MONGODB_URI=mongodb://localhost:27017/inventory-management

# ============================================
# Encryption Key (32-byte hex string)
# Generate using: npm run generate-key
# ============================================
ENCRYPTION_KEY=abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890

# ============================================
# Application URL
# ============================================
NEXTAUTH_URL=http://localhost:3000

# ============================================
# Shopify OAuth Configuration
# Get from: https://partners.shopify.com/
# ============================================
SHOPIFY_API_KEY=abc123def456ghi789jkl012mno345pqr678stu901vwx234yz
SHOPIFY_API_SECRET=xyz789uvw456rst123opq012nml345ijk678efg901bcd234a
SHOPIFY_WEBHOOK_SECRET=optional-webhook-secret-here

# ============================================
# eBay OAuth Configuration
# Get from: https://developer.ebay.com/
# ============================================
EBAY_APP_ID=YourAppId-Prod-12345678-abcdef12
EBAY_DEV_ID=12345678901234567890123456789012
EBAY_CERT_ID=Prod-12345678-abcdef12-1234-5678-abcd-ef1234567890
EBAY_ENV=sandbox
```

## Step 8: Verify .env File

### Check File Location

Make sure `.env` is in the **root directory** (same folder as `package.json`):

```
poc-demo/
├── .env          ← Should be here
├── package.json
├── next.config.js
└── ...
```

### Check File Format

- ✅ No spaces around `=`
- ✅ No quotes around values (unless needed)
- ✅ One variable per line
- ✅ No trailing spaces

**Correct:**
```env
MONGODB_URI=mongodb://localhost:27017/inventory-management
```

**Wrong:**
```env
MONGODB_URI = mongodb://localhost:27017/inventory-management  ← Spaces
MONGODB_URI="mongodb://localhost:27017/inventory-management"  ← Quotes (usually not needed)
```

## Step 9: Restart Server

**Important:** After creating/updating `.env` file:

1. **Stop your server** (Ctrl+C in terminal)
2. **Start it again:**
   ```bash
   npm run dev
   ```

Environment variables are loaded when the server starts, so you must restart!

## Step 10: Verify Configuration

### Test MongoDB Connection

1. Start your server: `npm run dev`
2. Go to dashboard: `http://localhost:3000/dashboard`
3. Check console for MongoDB connection errors

### Test Shopify Configuration

1. Click "Connect Shopify" button
2. If you see "Shopify API credentials not configured" error:
   - Check `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET` in `.env`
   - Make sure there are no typos
   - Restart server

### Test eBay Configuration

1. Click "Connect eBay" button
2. If OAuth fails:
   - Check all eBay credentials in `.env`
   - Verify redirect URI matches

## Common Mistakes to Avoid

### ❌ Mistake 1: Wrong File Name
- Wrong: `.env.local`, `env`, `.env.txt`
- Correct: `.env` (exactly)

### ❌ Mistake 2: Wrong Location
- Wrong: In `app/` folder, in `components/` folder
- Correct: Root directory (same as `package.json`)

### ❌ Mistake 3: Spaces in Values
- Wrong: `MONGODB_URI = mongodb://...`
- Correct: `MONGODB_URI=mongodb://...`

### ❌ Mistake 4: Forgetting to Restart
- After changing `.env`, always restart server!

### ❌ Mistake 5: Committing .env to Git
- `.env` should be in `.gitignore`
- Never commit secrets to version control

## Quick Setup Checklist

- [ ] Created `.env` file in root directory
- [ ] Generated encryption key (`npm run generate-key`)
- [ ] Added `ENCRYPTION_KEY` to `.env`
- [ ] Added `MONGODB_URI` to `.env`
- [ ] Added `NEXTAUTH_URL` to `.env`
- [ ] Got Shopify API credentials
- [ ] Added `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET`
- [ ] Got eBay credentials (if using eBay)
- [ ] Added eBay credentials to `.env`
- [ ] Restarted server after creating `.env`
- [ ] Verified no errors in console

## Security Best Practices

1. **Never commit `.env` to Git**
   - Check `.gitignore` includes `.env`
   - Use `.env.example` for templates

2. **Use Strong Encryption Key**
   - Generate unique key for each environment
   - Never reuse keys

3. **Rotate Credentials**
   - Change API keys periodically
   - Update `.env` when rotating

4. **Different Keys for Dev/Prod**
   - Use different credentials for development and production
   - Never use production keys in development

## Production Setup

For production deployment:

1. **Update URLs:**
   ```env
   NEXTAUTH_URL=https://yourdomain.com
   ```

2. **Use Production Credentials:**
   - Get production API keys from platforms
   - Use production MongoDB URI

3. **Set Environment Variables:**
   - Most hosting platforms (Vercel, Netlify) have environment variable settings
   - Add variables in hosting dashboard
   - Don't upload `.env` file directly

## Troubleshooting

### Problem: "ENCRYPTION_KEY environment variable is not set"

**Solution:**
1. Check `.env` file exists
2. Verify `ENCRYPTION_KEY` is in `.env`
3. Restart server

### Problem: "MongoDB connection failed"

**Solution:**
1. Check `MONGODB_URI` is correct
2. Verify MongoDB is running
3. Test connection string

### Problem: "Shopify API credentials not configured"

**Solution:**
1. Check `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET` exist
2. Verify no typos
3. Restart server

### Problem: Variables not loading

**Solution:**
1. Check file is named exactly `.env`
2. Check file is in root directory
3. Restart server
4. Check for syntax errors (no spaces around `=`)

---

## Quick Reference

**Generate Encryption Key:**
```bash
npm run generate-key
```

**Check if .env exists:**
```bash
ls .env
# or on Windows:
dir .env
```

**View .env (be careful with secrets):**
```bash
cat .env
# or on Windows:
type .env
```

**Restart Server:**
```bash
# Stop: Ctrl+C
# Start: npm run dev
```

---

**Remember:** Always restart your server after changing `.env` file!

