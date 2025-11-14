# Step-by-Step Guide: How to Fetch Shopify Products to Dashboard

This guide will walk you through the complete process of fetching products from Shopify and displaying them on your dashboard.

## Prerequisites Checklist

Before starting, make sure you have:

- [ ] Shopify store connected (you see it in "Connected Platforms")
- [ ] MongoDB running and connected
- [ ] Your `.env` file configured correctly
- [ ] Development server running (`npm run dev`)

## Step 1: Verify Shopify Connection

### 1.1 Check Connection Status

1. Open your dashboard: `http://localhost:3000/dashboard`
2. Scroll to **"Connected Platforms"** section
3. Find your Shopify store
4. Verify it shows:
   - ✅ Green checkmark (connected)
   - Status: "idle" (not syncing or error)
   - Store domain displayed

### 1.2 Test Connection (Optional)

1. Click the **"Test"** button next to your Shopify store
2. You should see: `✅ Connection test successful!`
3. If it fails, check your API credentials in `.env`

## Step 2: Sync Products from Shopify

### 2.1 Start the Sync

1. In the **"Connected Platforms"** section
2. Find your Shopify store card
3. Click the **"Sync"** button (blue button with refresh icon)
4. Wait for the sync to complete (this may take a few minutes)

### 2.2 Monitor Sync Progress

**In Browser Console (F12):**
- Open Developer Tools (Press F12)
- Go to **Console** tab
- You should see logs like:
  ```
  Starting Shopify sync for your-store
  Fetched X products from Shopify
  Fetching inventory levels for X variants...
  ✅ Created product: SKU-001 (Qty: 50)
  ✅ Shopify sync completed: X created, Y updated, Z skipped
  ```

**On Screen:**
- The sync button will show a spinning icon
- Wait for the success alert message

### 2.3 Check Sync Results

After sync completes, you'll see an alert:
```
Sync completed!

Created: 10
Updated: 5
Failed: 0
Skipped: 2 (no inventory)
```

## Step 3: View Products on Dashboard

### 3.1 Refresh Products List

1. Scroll down to **"Products Inventory"** section
2. Click the **"Refresh"** button
3. Products should appear in the table

### 3.2 Verify Products Display

You should see:
- **Stats Cards** at the top:
  - Total Products count
  - Total Inventory quantity
  - Total Value

- **Products Table** with:
  - Product names
  - SKUs
  - Platform badges (Shopify, WooCommerce, eBay)
  - Inventory quantities
  - Prices
  - Last synced dates

## Step 4: Troubleshooting

### Problem: Sync shows "0 created, 0 updated"

**Possible Causes:**
1. **No products in Shopify store**
   - Solution: Add products to your Shopify store first
   - Products must have SKUs and inventory > 0

2. **All products have zero inventory**
   - Solution: The system skips products with no inventory
   - Add inventory to products in Shopify

3. **Products don't have SKUs**
   - Solution: Add SKUs to product variants in Shopify

**Check:**
- Use "Preview" button to see what products are available
- Check console logs for skipped items

### Problem: Products not showing after sync

**Step-by-Step Fix:**

1. **Check Database:**
   - Click "Debug" button in Products Inventory section
   - Check if products count > 0
   - If 0, products weren't saved

2. **Check Console Logs:**
   - Open browser console (F12)
   - Look for error messages
   - Check for "Skipping product" messages

3. **Verify MongoDB Connection:**
   - Check `MONGODB_URI` in `.env`
   - Ensure MongoDB is running
   - Test connection

4. **Check Sync Logs:**
   - Look at sync completion message
   - Verify "Created" count > 0
   - Check for errors

5. **Refresh Products:**
   - Click "Refresh" button
   - Check if products appear

### Problem: "No products found" message

**Solutions:**

1. **Run Sync First:**
   - Click "Sync" on your Shopify platform
   - Wait for completion
   - Then refresh products list

2. **Check if Products Have Inventory:**
   - Products with 0 inventory are skipped
   - Add inventory in Shopify
   - Sync again

3. **Verify Products Exist:**
   - Use "Preview" button to test
   - Check Shopify admin for products

## Step 5: Detailed Sync Process

### What Happens During Sync:

1. **Fetch Products** (Step 1)
   ```
   → Calls Shopify API: GET /products.json
   → Gets all products with variants
   → Logs: "Fetched X products from Shopify"
   ```

2. **Fetch Inventory** (Step 2)
   ```
   → Collects inventory_item_ids from variants
   → Calls Shopify Inventory API
   → Gets actual inventory quantities
   → Logs: "Fetched inventory for X variants"
   ```

3. **Process Each Product** (Step 3)
   ```
   For each variant:
   → Check if inventory > 0
   → Skip if inventory = 0
   → Find or create product in database
   → Save with inventory quantity
   → Log: "✅ Created product: SKU (Qty: X)"
   ```

4. **Save to Database** (Step 4)
   ```
   → Products saved to MongoDB
   → Platform mappings created
   → Master quantities calculated
   → Log: "✅ Saved product: SKU"
   ```

5. **Complete** (Step 5)
   ```
   → Update sync status
   → Create sync log
   → Return success message
   → Log: "✅ Shopify sync completed"
   ```

## Step 6: Verify Data in Database

### Using Debug Button:

1. Click **"Debug"** button in Products Inventory
2. Check the alert for:
   - Product count
   - Platform count
   - Sample products

### Using Browser Console:

```javascript
// Open browser console (F12)
// Run this command:
fetch('/api/products/debug')
  .then(r => r.json())
  .then(data => console.log(data));
```

### Check MongoDB Directly:

```bash
# Connect to MongoDB
mongosh

# Use your database
use inventory-management

# Count products
db.products.countDocuments({ userId: "default-user" })

# List products
db.products.find({ userId: "default-user" }).limit(5)
```

## Step 7: Complete Workflow

### Full Process from Start to Finish:

```
1. Connect Shopify
   ↓
2. Click "Sync" button
   ↓
3. Wait for sync (watch console)
   ↓
4. See success message
   ↓
5. Scroll to "Products Inventory"
   ↓
6. Click "Refresh" button
   ↓
7. Products appear in table
   ↓
8. View product details
```

## Common Issues & Quick Fixes

### Issue: "Sync failed" error

**Fix:**
1. Check Shopify API credentials in `.env`
2. Verify store domain is correct
3. Check browser console for detailed error
4. Ensure Shopify app has correct permissions

### Issue: Products sync but don't appear

**Fix:**
1. Click "Refresh" button in Products Inventory
2. Check "Debug" button for product count
3. Verify userId matches (should be "default-user")
4. Check browser console for API errors

### Issue: Only some products appear

**Fix:**
1. Products with 0 inventory are skipped
2. Check sync message for "Skipped" count
3. Add inventory to products in Shopify
4. Sync again

### Issue: "Network error" during sync

**Fix:**
1. Check internet connection
2. Verify Shopify API is accessible
3. Check if Shopify store is online
4. Try again after a few seconds

## Testing the Complete Flow

### Test Script:

1. **Connect Shopify** ✅
   - Click "Connect Shopify"
   - Enter store domain
   - Authorize

2. **Test Connection** ✅
   - Click "Test" button
   - Should show success

3. **Sync Products** ✅
   - Click "Sync" button
   - Wait for completion
   - Check success message

4. **View Products** ✅
   - Scroll to Products Inventory
   - Click "Refresh"
   - Products should appear

5. **Verify Data** ✅
   - Check stats cards
   - Verify product table
   - Check quantities are correct

## Expected Results

### After Successful Sync:

**Console Logs:**
```
Starting Shopify sync for your-store
Fetched 25 products from Shopify
Fetching inventory levels for 30 variants...
Fetched inventory for 28 variants
✅ Created product: SKU-001 (Qty: 50)
✅ Created product: SKU-002 (Qty: 30)
...
✅ Shopify sync completed: 15 created, 0 updated, 0 failed, 13 skipped (no inventory)
📊 Total products in database: 15
```

**Dashboard:**
- Stats show: Total Products: 15
- Products table shows 15 products
- Each product shows:
  - Name, SKU, Platform badge
  - Inventory quantity
  - Price and value
  - Last synced date

## Next Steps After Fetching

1. **Connect More Platforms** - Add WooCommerce or eBay
2. **Set Up Webhooks** - For real-time updates
3. **Review Products** - Check inventory levels
4. **Sync Regularly** - Keep data up to date

## Quick Reference Commands

### Check Products via API:

```bash
# Get products list
curl http://localhost:3000/api/products/list?userId=default-user

# Debug products
curl http://localhost:3000/api/products/debug?userId=default-user
```

### Check in Browser Console:

```javascript
// Fetch products
fetch('/api/products/list?userId=default-user')
  .then(r => r.json())
  .then(data => {
    console.log('Products:', data.products);
    console.log('Total:', data.pagination.total);
  });
```

---

## Still Having Issues?

1. **Check Console Logs** - Look for error messages
2. **Use Debug Button** - Verify database state
3. **Test Connection** - Ensure API works
4. **Check MongoDB** - Verify database connection
5. **Review Sync Logs** - Check what was processed

The key is: **Sync first, then Refresh products list!**

