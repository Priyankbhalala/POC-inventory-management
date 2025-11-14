# 🚀 Quick Start: Fetch Shopify Products to Dashboard

## Simple 3-Step Process

### ✅ Step 1: Verify Connection
```
Dashboard → Connected Platforms → Find Shopify Store
```
- Should show: ✅ Green checkmark
- Status: "idle" (not error)

### ✅ Step 2: Sync Products
```
Click "Sync" button → Wait for completion → See success message
```

**What to expect:**
- Button shows spinning icon
- Console shows: "Starting Shopify sync..."
- Alert shows: "Sync completed! Created: X, Updated: Y"

### ✅ Step 3: View Products
```
Scroll down → Products Inventory section → Click "Refresh"
```

**What you'll see:**
- Stats cards with totals
- Products table with all items
- Inventory quantities and prices

---

## Detailed Steps

### Step 1: Open Dashboard
1. Go to: `http://localhost:3000/dashboard`
2. Make sure your server is running: `npm run dev`

### Step 2: Find Your Shopify Store
1. Scroll to **"Connected Platforms"** section
2. Look for your Shopify store card
3. It should show:
   - Store name
   - Green checkmark ✅
   - Status: "idle"

### Step 3: Click Sync Button
1. Find the **"Sync"** button (blue button with refresh icon)
2. Click it
3. **Wait** - Don't close the page!

### Step 4: Watch Console (Optional but Recommended)
1. Press **F12** to open Developer Tools
2. Go to **Console** tab
3. You should see:
   ```
   Starting Shopify sync for your-store
   Fetched 25 products from Shopify
   Fetching inventory levels...
   ✅ Created product: SKU-001 (Qty: 50)
   ✅ Created product: SKU-002 (Qty: 30)
   ...
   ✅ Shopify sync completed: 15 created, 0 updated, 0 failed
   ```

### Step 5: Check Success Message
After sync completes, you'll see an alert:
```
Sync completed!

Created: 15
Updated: 0
Failed: 0
Skipped: 10 (no inventory)
```

### Step 6: View Products
1. Scroll down to **"Products Inventory"** section
2. Click the **"Refresh"** button
3. Products should appear in the table!

---

## Troubleshooting

### ❌ Problem: "No products found"

**Solution:**
1. Click **"Debug"** button
2. Check product count
3. If 0, you need to sync first:
   - Go back to Connected Platforms
   - Click "Sync" on Shopify
   - Wait for completion
   - Then refresh products

### ❌ Problem: Sync shows "0 created"

**Possible reasons:**
1. **No products in Shopify** → Add products first
2. **All products have 0 inventory** → Add inventory in Shopify
3. **Products don't have SKUs** → Add SKUs to variants

**Fix:**
- Use "Preview" button to see available products
- Check console for "Skipping product" messages

### ❌ Problem: Products sync but don't appear

**Solution:**
1. Click **"Refresh"** button in Products Inventory
2. Check **"Debug"** button for product count
3. Verify products were saved (should show count > 0)

---

## Visual Flow

```
┌─────────────────┐
│  Dashboard      │
└────────┬────────┘
         │
    ┌────▼────┐
    │ Shopify │
    │ Store   │
    └────┬────┘
         │
    ┌────▼────┐
    │  Sync   │ ← Click this button!
    │ Button  │
    └────┬────┘
         │
    ┌────▼──────────────┐
    │ Fetching Products│
    │ from Shopify API │
    └────┬──────────────┘
         │
    ┌────▼──────────────┐
    │ Fetching Inventory│
    │ from Inventory API│
    └────┬──────────────┘
         │
    ┌────▼──────────────┐
    │ Saving to MongoDB  │
    │ (only if Qty > 0)  │
    └────┬──────────────┘
         │
    ┌────▼──────────────┐
    │ Products Inventory│
    │ Section           │
    └────┬──────────────┘
         │
    ┌────▼──────────────┐
    │ Click "Refresh"   │
    │ Products Appear!  │
    └───────────────────┘
```

---

## Quick Checklist

Before syncing:
- [ ] Shopify store is connected (green checkmark)
- [ ] Store has products with inventory
- [ ] Products have SKUs
- [ ] MongoDB is running

During sync:
- [ ] Clicked "Sync" button
- [ ] Waiting for completion
- [ ] Watching console logs (optional)

After sync:
- [ ] Saw success message
- [ ] Scrolled to Products Inventory
- [ ] Clicked "Refresh" button
- [ ] Products appear in table

---

## Still Not Working?

1. **Check Debug Button:**
   - Click "Debug" in Products Inventory
   - Check product count
   - Verify platforms are connected

2. **Check Console:**
   - Press F12
   - Look for error messages
   - Check for "Skipping product" logs

3. **Verify Sync:**
   - Make sure sync completed successfully
   - Check sync message for counts
   - Verify "Created" count > 0

4. **Check MongoDB:**
   - Verify MongoDB is running
   - Check connection string in `.env`
   - Test database connection

---

**Remember:** Sync first, then Refresh products list!



