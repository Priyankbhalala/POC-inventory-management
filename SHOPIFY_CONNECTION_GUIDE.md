# How to Connect Your Shopify Account - Step by Step Guide

This guide will walk you through connecting your Shopify store to the inventory management platform.

## Prerequisites

Before you start, make sure you have:
- ✅ A Shopify store (development store or production store)
- ✅ Admin access to your Shopify store
- ✅ Shopify Partner account (free to create)
- ✅ Your `.env` file configured with Shopify API credentials

## Step 1: Create a Shopify App

### 1.1 Sign up for Shopify Partners (if you don't have an account)

1. Go to [https://partners.shopify.com/](https://partners.shopify.com/)
2. Click **"Sign up"** or **"Log in"** if you already have an account
3. Create a free partner account (if needed)

### 1.2 Create a New App

1. Once logged in, go to **"Apps"** in the left sidebar
2. Click **"Create app"** button
3. Choose **"Create app manually"** (not from template)
4. Fill in the app details:
   - **App name**: `Inventory Management Platform` (or any name you prefer)
   - **App URL**: `http://localhost:3000` (or your production URL)
   - Click **"Create app"**

### 1.3 Configure App Settings

1. In your app dashboard, go to **"App setup"** tab
2. Scroll down to **"App URL"** section:
   - **Allowed redirection URL(s)**: Add your callback URL
     ```
     http://localhost:3000/api/platforms/shopify/callback
     ```
     (For production, use your actual domain)

3. Scroll to **"Admin API integration scopes"** section:
   - Click **"Configure"**
   - Select the following scopes (permissions):
     - ✅ `read_products` - Read product information
     - ✅ `write_products` - Update product information
     - ✅ `read_orders` - Read order information
     - ✅ `read_inventory` - Read inventory levels
     - ✅ `write_inventory` - Update inventory levels
   - Click **"Save"**

### 1.4 Get Your API Credentials

1. Go to **"API credentials"** tab in your app dashboard
2. Under **"Client credentials"**, you'll see:
   - **API key** (also called Client ID)
   - **API secret key** (also called Client Secret)
3. **Copy both values** - you'll need them for your `.env` file

## Step 2: Configure Environment Variables

1. Open your `.env` file in the project root
2. Add your Shopify credentials:

```env
SHOPIFY_API_KEY=your-api-key-here
SHOPIFY_API_SECRET=your-api-secret-here
NEXTAUTH_URL=http://localhost:3000
```

**Example:**
```env
SHOPIFY_API_KEY=abc123def456ghi789
SHOPIFY_API_SECRET=xyz789uvw456rst123
NEXTAUTH_URL=http://localhost:3000
```

3. **Save** the `.env` file
4. **Restart** your development server if it's running:
   ```bash
   # Stop the server (Ctrl+C) and restart
   npm run dev
   ```

## Step 3: Connect Your Shopify Store

### 3.1 Start Your Application

1. Make sure your development server is running:
   ```bash
   npm run dev
   ```

2. Open your browser and go to:
   ```
   http://localhost:3000
   ```

3. Click **"Go to Dashboard"** or navigate to:
   ```
   http://localhost:3000/dashboard
   ```

### 3.2 Initiate Connection

1. On the dashboard, you'll see three platform cards
2. Click on the **"Shopify"** card (green card with store icon)
3. A modal will open asking for your Shopify store domain

### 3.3 Enter Store Domain

1. In the modal, enter your Shopify store domain:
   - Format: `your-store-name.myshopify.com`
   - **Do NOT** include `https://` or `http://`
   - **Do NOT** include trailing slashes
   
   **Examples:**
   - ✅ `my-awesome-store.myshopify.com`
   - ✅ `test-store.myshopify.com`
   - ❌ `https://my-store.myshopify.com` (wrong)
   - ❌ `my-store.myshopify.com/` (wrong)

2. Click **"Connect"** button

### 3.4 Authorize the App

1. You'll be redirected to Shopify's authorization page
2. Review the permissions being requested:
   - Read products
   - Write products
   - Read orders
   - Read inventory
   - Write inventory

3. Click **"Install app"** or **"Allow"** to authorize

### 3.5 Success!

1. After authorization, you'll be automatically redirected back to your dashboard
2. You'll see a **green success notification** in the top-right corner:
   ```
   Shopify connected successfully! 🎉
   ```
3. Your Shopify store will now appear in the **"Connected Platforms"** section
4. The store will show:
   - Store name
   - Connection status (green checkmark)
   - Last sync time
   - Sync button

## Step 4: Sync Your Inventory

### 4.1 Initial Sync

1. After connecting, click the **"Sync"** button next to your Shopify store
2. The system will:
   - Fetch all products from your Shopify store
   - Map them by SKU
   - Store them in the central database
   - Show sync progress

3. Wait for the sync to complete (this may take a few minutes for large stores)

4. You'll see a success message showing:
   - Number of products created
   - Number of products updated
   - Any errors (if any)

## Troubleshooting

### Problem: "Shopify API credentials not configured"

**Solution:**
- Check your `.env` file has `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET`
- Make sure there are no extra spaces or quotes around the values
- Restart your development server after updating `.env`

### Problem: "Invalid HMAC" or "Invalid redirect URI"

**Solution:**
- Verify the redirect URL in Shopify app settings matches exactly:
  ```
  http://localhost:3000/api/platforms/shopify/callback
  ```
- Make sure there are no trailing slashes
- Check that `NEXTAUTH_URL` in `.env` matches your actual URL

### Problem: "Connection failed" error

**Solution:**
- Verify your store domain is correct (must end with `.myshopify.com`)
- Check that you have admin access to the store
- Ensure the app is properly configured in Shopify Partners
- Check browser console for detailed error messages

### Problem: Redirect doesn't work

**Solution:**
- Make sure your app is running on the correct port (default: 3000)
- Check that `NEXTAUTH_URL` matches your actual URL
- Verify the callback URL in Shopify app settings is correct
- Try using `http://127.0.0.1:3000` instead of `http://localhost:3000`

### Problem: "Missing code or shop" error

**Solution:**
- This usually means the OAuth flow was interrupted
- Try connecting again from the dashboard
- Make sure you complete the authorization on Shopify's page

## Testing with a Development Store

If you don't have a production store, you can create a free development store:

1. Go to [Shopify Partners Dashboard](https://partners.shopify.com/)
2. Click **"Stores"** → **"Add store"**
3. Choose **"Development store"**
4. Fill in the details and create the store
5. Use this store domain when connecting

## Production Setup

For production deployment:

1. **Update Redirect URL** in Shopify app settings:
   ```
   https://yourdomain.com/api/platforms/shopify/callback
   ```

2. **Update `.env` file**:
   ```env
   NEXTAUTH_URL=https://yourdomain.com
   SHOPIFY_API_KEY=your-production-api-key
   SHOPIFY_API_SECRET=your-production-api-secret
   ```

3. **Deploy your application** to your hosting provider

4. **Test the connection** using the same steps above

## Security Notes

- ✅ Never commit your `.env` file to version control
- ✅ Keep your API secret secure
- ✅ Use different credentials for development and production
- ✅ Regularly rotate your API keys
- ✅ Only grant necessary permissions (scopes)

## Next Steps

After connecting Shopify:

1. **Connect other platforms** (WooCommerce, eBay) if needed
2. **Run initial sync** to import all products
3. **Set up webhooks** for real-time updates (optional)
4. **Configure sync rules** for conflict resolution
5. **Monitor sync logs** to track operations

## Need Help?

If you encounter issues:

1. Check the browser console for error messages
2. Review the sync logs in the dashboard
3. Verify all environment variables are set correctly
4. Ensure your Shopify app has the correct permissions
5. Check that your store domain is correct

---

**Quick Checklist:**

- [ ] Created Shopify Partner account
- [ ] Created Shopify app
- [ ] Configured redirect URL
- [ ] Selected required scopes
- [ ] Copied API key and secret
- [ ] Added credentials to `.env` file
- [ ] Restarted development server
- [ ] Opened dashboard
- [ ] Clicked "Connect Shopify"
- [ ] Entered store domain
- [ ] Authorized app on Shopify
- [ ] Saw success notification
- [ ] Store appears in connected platforms
- [ ] Ran initial sync

