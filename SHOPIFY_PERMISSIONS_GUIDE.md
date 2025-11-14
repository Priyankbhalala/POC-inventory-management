# Shopify Permissions Guide: How to Configure Permissions for Inventory Data

This guide explains what permissions (scopes) are needed in your Shopify app to fetch inventory data and how to configure them.

## Required Permissions for Inventory Management

To fetch inventory data from Shopify, your app needs the following permissions (scopes):

### Essential Permissions

1. **`read_products`** ✅
   - **Purpose**: Read product information, variants, and basic inventory data
   - **Required for**: Fetching product details, SKUs, prices, and variant information
   - **What it allows**: 
     - View all products in your store
     - Read product titles, descriptions, images
     - Read variant information (SKU, price, barcode)
     - Read basic inventory quantities (if available)

2. **`read_inventory`** ✅ **CRITICAL FOR INVENTORY**
   - **Purpose**: Read detailed inventory levels from inventory locations
   - **Required for**: Fetching accurate inventory quantities from all locations
   - **What it allows**:
     - Read inventory levels for all inventory items
     - Access inventory location data
     - Read available quantities per location
     - Access inventory item IDs (needed for accurate inventory fetching)

3. **`write_inventory`** ✅ (Optional but recommended)
   - **Purpose**: Update inventory levels
   - **Required for**: Updating inventory quantities (if you want to sync back to Shopify)
   - **What it allows**:
     - Update inventory levels
     - Adjust inventory quantities
     - Set inventory at specific locations

### Additional Recommended Permissions

4. **`write_products`** ✅ (Optional)
   - **Purpose**: Update product information
   - **Required for**: Modifying products, prices, or product details
   - **What it allows**: Update product information, prices, descriptions

5. **`read_orders`** ✅ (Optional)
   - **Purpose**: Read order information
   - **Required for**: Syncing order data and tracking sales
   - **What it allows**: View orders, order items, and order status

## Current Configuration

Your application currently requests these scopes:
```
read_products,write_products,read_orders,read_inventory,write_inventory
```

This configuration is **correct** and includes all necessary permissions for inventory management.

---

## Step-by-Step: How to Configure Permissions in Shopify

### Step 1: Access Your Shopify App Settings

1. Go to [https://partners.shopify.com/](https://partners.shopify.com/)
2. Log in to your Shopify Partners account
3. Navigate to **"Apps"** in the left sidebar
4. Click on your app (or create a new one if you haven't)

### Step 2: Configure Admin API Scopes

1. In your app dashboard, go to **"App setup"** tab
2. Scroll down to **"Admin API integration scopes"** section
3. Click **"Configure"** button

### Step 3: Select Required Permissions

You'll see a list of available scopes. Select the following:

#### Products Section:
- ✅ **`read_products`** - Read product information
- ✅ **`write_products`** - Update product information (optional)

#### Inventory Section:
- ✅ **`read_inventory`** - **REQUIRED** - Read inventory levels
- ✅ **`write_inventory`** - Update inventory levels (optional but recommended)

#### Orders Section:
- ✅ **`read_orders`** - Read order information (optional)

### Step 4: Save Configuration

1. After selecting all required permissions, click **"Save"**
2. You'll see a confirmation message

### Step 5: Re-authenticate Your Store

**Important**: If you've already connected your store, you need to reconnect it after changing permissions:

1. Go to your dashboard: `http://localhost:3000/dashboard`
2. Find your connected Shopify store
3. **Disconnect** it (if there's a disconnect option) or delete the connection
4. Click **"Connect Shopify"** again
5. You'll be redirected to Shopify to approve the new permissions
6. Click **"Install app"** or **"Allow"** to grant permissions

---

## Verifying Permissions Are Set Correctly

### Method 1: Check in Shopify Partners Dashboard

1. Go to your app in Shopify Partners
2. Navigate to **"App setup"** → **"Admin API integration scopes"**
3. Verify these scopes are selected:
   - `read_products`
   - `read_inventory`
   - `write_inventory` (optional)
   - `write_products` (optional)
   - `read_orders` (optional)

### Method 2: Check During OAuth Flow

When connecting your store, the permission screen should show:
- ✅ "Read products"
- ✅ "Read inventory"
- ✅ "Update inventory" (if write_inventory is enabled)
- ✅ "Update products" (if write_products is enabled)
- ✅ "Read orders" (if read_orders is enabled)

### Method 3: Test API Access

1. Go to your dashboard
2. Find your connected Shopify store
3. Click **"Test"** button
4. If permissions are correct, you should see: `✅ Connection test successful!`
5. If permissions are missing, you'll see an error like:
   - `403 Forbidden`
   - `Insufficient permissions`
   - `Access denied`

---

## Common Issues and Solutions

### Issue 1: "403 Forbidden" or "Access Denied" Error

**Problem**: App doesn't have required permissions

**Solution**:
1. Check app scopes in Shopify Partners dashboard
2. Ensure `read_inventory` is selected
3. Reconnect your store to grant new permissions

### Issue 2: Inventory Shows as 0 or Null

**Problem**: `read_inventory` permission might be missing

**Solution**:
1. Verify `read_inventory` scope is enabled in app settings
2. Reconnect your store
3. Try the **"Preview"** button to test inventory fetching

### Issue 3: Can't Fetch Inventory Levels

**Problem**: Missing `inventory_item_id` in product variants

**Solution**:
1. Ensure `read_products` AND `read_inventory` are both enabled
2. `read_products` alone is not enough for accurate inventory
3. You need `read_inventory` to access inventory levels API

### Issue 4: "Insufficient Scopes" Error

**Problem**: Store was connected before permissions were updated

**Solution**:
1. Disconnect the store from your dashboard
2. Update app permissions in Shopify Partners
3. Reconnect the store
4. Approve the new permissions

---

## Permission Details Explained

### Why `read_inventory` is Critical

Without `read_inventory` permission:
- ❌ You can only see `inventory_quantity` from product variants (may be outdated)
- ❌ You cannot access the Inventory Levels API
- ❌ You cannot get accurate inventory from multiple locations
- ❌ You cannot see real-time inventory updates

With `read_inventory` permission:
- ✅ You can access the Inventory Levels API
- ✅ You get accurate inventory from all locations
- ✅ You can fetch inventory using `inventory_item_id`
- ✅ You get real-time inventory data

### API Endpoints Requiring Permissions

| Endpoint | Required Permission | Purpose |
|----------|-------------------|---------|
| `GET /admin/api/2024-10/products.json` | `read_products` | Fetch products and variants |
| `GET /admin/api/2024-10/inventory_levels.json` | `read_inventory` | Fetch inventory levels |
| `GET /admin/api/2024-10/inventory_items/{id}.json` | `read_inventory` | Get inventory item details |
| `PUT /admin/api/2024-10/inventory_levels/adjust.json` | `write_inventory` | Update inventory levels |
| `GET /admin/api/2024-10/orders.json` | `read_orders` | Fetch orders |

---

## Quick Checklist

Before connecting your Shopify store, ensure:

- [ ] App is created in Shopify Partners
- [ ] `read_products` scope is enabled
- [ ] `read_inventory` scope is enabled ⚠️ **CRITICAL**
- [ ] `write_inventory` scope is enabled (if you want to update inventory)
- [ ] App URL and redirect URL are configured correctly
- [ ] API credentials are in your `.env` file
- [ ] Store is ready to be connected

---

## Testing Permissions

### Test 1: Connection Test
1. Go to dashboard
2. Click **"Test"** button next to your Shopify store
3. Should show: `✅ Connection test successful!`

### Test 2: Preview Products
1. Click **"Preview"** button (Shopify only)
2. Enter number of products to fetch (e.g., 5)
3. Should show products with inventory data

### Test 3: Full Sync
1. Click **"Sync"** button
2. Check server console for logs
3. Should see: `Fetched X products from Shopify`
4. Should see: `Fetching inventory levels for X variants...`

---

## Troubleshooting

### If inventory is still not fetching:

1. **Check server logs** for permission errors:
   ```
   ❌ Shopify API Error: 403 Forbidden
   ❌ Insufficient permissions
   ```

2. **Verify scopes in code**:
   - Open: `app/api/platforms/shopify/oauth/route.ts`
   - Line 28 should have: `read_inventory` in the scopes string

3. **Reconnect store**:
   - Disconnect and reconnect to grant new permissions

4. **Check Shopify app settings**:
   - Ensure scopes are saved in Shopify Partners dashboard

---

## Summary

**Minimum Required Permissions for Inventory Fetching:**
- ✅ `read_products` - To get product and variant data
- ✅ `read_inventory` - **ESSENTIAL** - To get accurate inventory levels

**Recommended Additional Permissions:**
- ✅ `write_inventory` - To update inventory (if needed)
- ✅ `write_products` - To update products (if needed)
- ✅ `read_orders` - To sync order data (if needed)

**Current Configuration**: Your app is correctly configured with all necessary permissions! ✅

If you're still having issues, make sure to:
1. Reconnect your store after updating permissions
2. Check server logs for specific error messages
3. Use the "Test" and "Preview" buttons to verify access

