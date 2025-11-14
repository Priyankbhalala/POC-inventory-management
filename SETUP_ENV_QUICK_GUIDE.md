# 🚀 Quick Guide: How to Add Variables to .env File

## Step 1: Create .env File

### In Your Project Root Directory:

1. **Open your project folder** in a text editor (VS Code, Notepad++, etc.)
2. **Create a new file** named exactly: `.env`
3. **Make sure it's in the root** (same folder as `package.json`)

**File Structure:**
```
poc-demo/
├── .env          ← Create this file here
├── package.json
├── next.config.js
└── ...
```

## Step 2: Copy Template

**Copy this template** into your `.env` file:

```env
# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/inventory-management

# Encryption Key (generate using: npm run generate-key)
ENCRYPTION_KEY=replace-with-generated-key

# Application URL
NEXTAUTH_URL=http://localhost:3000

# Shopify OAuth (get from https://partners.shopify.com/)
SHOPIFY_API_KEY=your-shopify-api-key
SHOPIFY_API_SECRET=your-shopify-api-secret

# eBay OAuth (get from https://developer.ebay.com/)
EBAY_APP_ID=your-ebay-app-id
EBAY_DEV_ID=your-ebay-dev-id
EBAY_CERT_ID=your-ebay-cert-id
EBAY_ENV=sandbox
```

## Step 3: Generate Encryption Key

**Run this command:**
```bash
npm run generate-key
```

**Copy the output** and replace `replace-with-generated-key` in your `.env` file.

**Example:**
```env
ENCRYPTION_KEY=abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890
```

## Step 4: Add MongoDB URI

### For Local MongoDB:
```env
MONGODB_URI=mongodb://localhost:27017/inventory-management
```

### For MongoDB Atlas (Cloud):
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create cluster → Connect → Get connection string
3. Replace `<password>` with your password
4. Add to `.env`:
```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/inventory-management
```

## Step 5: Add Shopify Credentials

### Get Credentials:

1. **Go to:** https://partners.shopify.com/
2. **Login** → **Apps** → **Create app**
3. **Go to:** "API credentials" tab
4. **Copy:**
   - API key (Client ID)
   - API secret key (Client Secret)

### Add to .env:
```env
SHOPIFY_API_KEY=paste-your-api-key-here
SHOPIFY_API_SECRET=paste-your-api-secret-here
```

## Step 6: Add eBay Credentials (Optional)

### Get Credentials:

1. **Go to:** https://developer.ebay.com/
2. **Create application**
3. **Copy:**
   - App ID
   - Dev ID
   - Cert ID

### Add to .env:
```env
EBAY_APP_ID=paste-app-id-here
EBAY_DEV_ID=paste-dev-id-here
EBAY_CERT_ID=paste-cert-id-here
EBAY_ENV=sandbox
```

## Step 7: Save and Restart

1. **Save** the `.env` file
2. **Stop your server** (Ctrl+C)
3. **Start again:**
   ```bash
   npm run dev
   ```

## Complete Example .env File

```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/inventory-management

# Encryption Key (64 characters)
ENCRYPTION_KEY=abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890

# App URL
NEXTAUTH_URL=http://localhost:3000

# Shopify
SHOPIFY_API_KEY=abc123def456ghi789
SHOPIFY_API_SECRET=xyz789uvw456rst123

# eBay (optional)
EBAY_APP_ID=YourAppId-Prod-12345678
EBAY_DEV_ID=12345678901234567890
EBAY_CERT_ID=Prod-12345678-abcdef12
EBAY_ENV=sandbox
```

## Important Rules

✅ **DO:**
- Put `.env` in root directory
- Use exact variable names
- No spaces around `=`
- One variable per line
- Restart server after changes

❌ **DON'T:**
- Don't use quotes (usually)
- Don't add spaces: `KEY = value` ❌
- Don't commit `.env` to Git
- Don't share your `.env` file

## Quick Checklist

- [ ] Created `.env` file in root
- [ ] Generated encryption key
- [ ] Added `ENCRYPTION_KEY`
- [ ] Added `MONGODB_URI`
- [ ] Added `NEXTAUTH_URL`
- [ ] Added Shopify credentials (if using Shopify)
- [ ] Added eBay credentials (if using eBay)
- [ ] Saved file
- [ ] Restarted server

## Verify It Works

1. **Start server:** `npm run dev`
2. **Go to:** `http://localhost:3000/dashboard`
3. **Check console** for errors
4. **Try connecting** a platform

If you see "credentials not configured" error, check your `.env` file!

---

**Need help?** Check `HOW_TO_SETUP_ENV_FILE.md` for detailed instructions.



