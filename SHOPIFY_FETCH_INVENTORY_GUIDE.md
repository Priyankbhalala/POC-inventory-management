# How to Fetch Shopify Products with Inventory - Complete Guide

This guide explains how to fetch Shopify products along with their inventory levels.

## Overview

The system fetches products and inventory in two steps:
1. **Fetch Products** - Gets all products with variants from Shopify Products API
2. **Fetch Inventory Levels** - Gets actual inventory quantities from Shopify Inventory API

## How It Works

### Step 1: Fetch Products

```typescript
const products = await shopify.getAllProducts();
```

This fetches:
- Product information (title, description, vendor, etc.)
- Variants (SKU, price, inventory_item_id)
- Basic inventory_quantity (may not be accurate)

### Step 2: Fetch Inventory Levels

```typescript
// Collect inventory_item_ids from variants
const variantMap = new Map();
products.forEach(product => {
  product.variants.forEach(variant => {
    variantMap.set(variant.id, {
      inventory_item_id: variant.inventory_item_id
    });
  });
});

// Fetch actual inventory levels
const inventoryMap = await shopify.getInventoryLevelsForVariants(variantMap);
```

This fetches:
- Actual inventory quantities from Inventory API
- Sums inventory across all locations
- Returns accurate inventory counts

### Step 3: Combine Data

```typescript
const inventoryQuantity = inventoryMap.get(variantId) ?? variant.inventory_quantity ?? 0;
```

## API Endpoints

### 1. Sync All Products (Full Sync)

**Endpoint:** `POST /api/platforms/sync`

**Request:**
```json
{
  "platformId": "your-platform-id",
  "userId": "default-user",
  "syncType": "full"
}
```

**Response:**
```json
{
  "success": true,
  "syncLog": {
    "itemsCreated": 10,
    "itemsUpdated": 5,
    "itemsFailed": 0,
    "status": "success"
  }
}
```

### 2. Fetch Products with Inventory (Test/Preview)

**Endpoint:** `POST /api/platforms/shopify/fetch-products`

**Request:**
```json
{
  "platformId": "your-platform-id",
  "userId": "default-user",
  "limit": 10
}
```

**Response:**
```json
{
  "success": true,
  "message": "Fetched 10 products with inventory",
  "store": "your-store",
  "products": [
    {
      "id": "123456",
      "title": "Product Name",
      "variants": [
        {
          "id": "789012",
          "sku": "SKU-001",
          "price": "29.99",
          "inventory_quantity": 50,
          "inventory_item_id": "345678",
          "actual_inventory": 50,
          "barcode": "1234567890"
        }
      ],
      "total_variants": 1,
      "total_inventory": 50
    }
  ],
  "summary": {
    "total_products": 10,
    "total_variants": 15,
    "variants_with_inventory": 15,
    "inventory_fetched": true
  }
}
```

## Using the Code

### Method 1: Using the Integration Class Directly

```typescript
import { ShopifyIntegration } from '@/lib/integrations/shopify';

// Initialize
const shopify = new ShopifyIntegration('your-store', 'access-token');

// Fetch products
const products = await shopify.getAllProducts();

// Prepare variant map
const variantMap = new Map();
for (const product of products) {
  for (const variant of product.variants || []) {
    variantMap.set(variant.id.toString(), {
      inventory_item_id: variant.inventory_item_id?.toString()
    });
  }
}

// Fetch inventory
const inventoryMap = await shopify.getInventoryLevelsForVariants(variantMap);

// Use the data
for (const product of products) {
  for (const variant of product.variants || []) {
    const variantId = variant.id.toString();
    const inventory = inventoryMap.get(variantId) ?? 0;
    console.log(`SKU: ${variant.sku}, Inventory: ${inventory}`);
  }
}
```

### Method 2: Using the API Endpoint

```typescript
// Fetch products with inventory
const response = await fetch('/api/platforms/shopify/fetch-products', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    platformId: 'your-platform-id',
    limit: 10
  })
});

const data = await response.json();
console.log('Products with inventory:', data.products);
```

## Testing

### Test via Dashboard

1. Go to your dashboard
2. Find your Shopify store
3. Click "Sync" button
4. Check the success message for counts

### Test via API

```bash
# Get your platform ID first
curl http://localhost:3000/api/platforms/list

# Fetch products with inventory
curl -X POST http://localhost:3000/api/platforms/shopify/fetch-products \
  -H "Content-Type: application/json" \
  -d '{
    "platformId": "your-platform-id",
    "limit": 5
  }'
```

### Test in Browser Console

```javascript
// Open browser console on dashboard page
fetch('/api/platforms/shopify/fetch-products', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    platformId: 'your-platform-id',
    limit: 5
  })
})
.then(r => r.json())
.then(data => console.log(data));
```

## Understanding Inventory Data

### Two Sources of Inventory

1. **Product API (`variant.inventory_quantity`)**
   - May not always be accurate
   - Can be null or outdated
   - Quick but less reliable

2. **Inventory API (`inventory_levels`)**
   - Accurate and up-to-date
   - Sums across all locations
   - More reliable but requires additional API call

### Which One to Use?

**Always use Inventory API** for accurate data:
```typescript
const inventoryQuantity = inventoryMap.get(variantId) ?? variant.inventory_quantity ?? 0;
```

This:
- Uses Inventory API data when available
- Falls back to variant.inventory_quantity
- Defaults to 0 if neither available

## Inventory Levels API Details

### How Inventory is Fetched

1. **Collect inventory_item_ids** from variants
2. **Batch fetch** inventory levels (50 items per request)
3. **Sum quantities** across all locations
4. **Map to variant IDs** for easy lookup

### Example Inventory Level Response

```json
{
  "inventory_levels": [
    {
      "inventory_item_id": "123456",
      "location_id": "789012",
      "available": 50,
      "updated_at": "2024-01-15T10:00:00Z"
    }
  ]
}
```

### Multiple Locations

If a product has inventory in multiple locations:
- Location 1: 30 units
- Location 2: 20 units
- **Total: 50 units** (summed automatically)

## Common Issues & Solutions

### Issue: Inventory shows 0 but product has stock

**Solution:**
- Check if `inventory_item_id` exists in variant
- Verify inventory tracking is enabled in Shopify
- Check if product is tracked in inventory locations

### Issue: Inventory API returns empty

**Solution:**
- Ensure product has `inventory_item_id`
- Check if inventory tracking is enabled
- Verify API permissions include `read_inventory`

### Issue: Slow fetching

**Solution:**
- Inventory is fetched in batches (50 items)
- For large stores, sync may take time
- Consider pagination or limiting products

## Best Practices

1. **Always fetch inventory separately** - Don't rely on `variant.inventory_quantity`
2. **Batch requests** - Fetch inventory in batches (50 items)
3. **Cache when possible** - Inventory doesn't change as frequently
4. **Handle errors gracefully** - Fall back to variant.inventory_quantity
5. **Log inventory fetches** - Track what's being fetched

## Code Examples

### Fetch Single Product Inventory

```typescript
const variantId = "123456";
const inventoryItemId = "789012";

// Get inventory for single item
const inventoryLevels = await shopify.getInventoryLevels([inventoryItemId]);
const totalInventory = inventoryLevels.reduce((sum, level) => sum + level.available, 0);
```

### Fetch All Products with Inventory

```typescript
// Get all products
const products = await shopify.getAllProducts();

// Get inventory for all variants
const variantMap = new Map();
products.forEach(p => {
  p.variants.forEach(v => {
    variantMap.set(v.id.toString(), {
      inventory_item_id: v.inventory_item_id?.toString()
    });
  });
});

const inventoryMap = await shopify.getInventoryLevelsForVariants(variantMap);

// Combine data
const productsWithInventory = products.map(product => ({
  ...product,
  variants: product.variants.map(variant => ({
    ...variant,
    actualInventory: inventoryMap.get(variant.id.toString()) ?? 0
  }))
}));
```

## Monitoring

Check console logs for:
- `Fetching inventory levels for X variants...`
- `Fetched inventory for X variants`
- `Mapped inventory for X variants`

These indicate successful inventory fetching.

## Next Steps

After fetching inventory:
1. Store in database (via sync endpoint)
2. Display in UI
3. Set up webhooks for real-time updates
4. Monitor inventory changes

---

**Quick Reference:**
- **Sync all:** `POST /api/platforms/sync`
- **Fetch preview:** `POST /api/platforms/shopify/fetch-products`
- **Test connection:** Click "Test" button in dashboard

