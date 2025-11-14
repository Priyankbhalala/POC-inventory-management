# Phase 2 Implementation: Initial Import & Mapping

This document describes the Phase 2 implementation for the inventory management platform, including initial import, auto-matching, and order import functionality.

## ✅ Completed Features

### 1. Enhanced Product Model

**File**: `models/Product.ts`

Added new fields:
- `mappingStatus`: `'mapped' | 'unmapped' | 'pending'` - Tracks if product is properly mapped
- `unmappedReason`: String - Explains why product is unmapped
- `locationId` and `locationName` in platform mappings - Tracks inventory locations

**Indexes added**:
- `barcode` index for faster barcode matching
- `userId + mappingStatus` index for querying unmapped products

### 2. Auto-Matching System

**File**: `lib/product-matching.ts`

Intelligent product matching by:
- **SKU matching** (high confidence)
- **Barcode matching** (medium confidence)
- **Both SKU and barcode** (highest confidence)

**Matching Logic**:
1. If both SKU and barcode provided:
   - If both match same product → High confidence
   - If SKU matches → High confidence
   - If barcode matches → Medium confidence
2. If only SKU provided → High confidence
3. If only barcode provided → Medium confidence
4. If neither matches → Unmapped status

### 3. Enhanced Sync Logic

**File**: `app/api/platforms/sync/route.ts`

**Improvements**:
- ✅ Fetches inventory locations from Shopify
- ✅ Uses auto-matching utility for SKU/barcode matching
- ✅ Tracks mapping status (mapped/unmapped/pending)
- ✅ Stores location information in platform mappings
- ✅ Automatically marks products as mapped when match found
- ✅ Creates unmapped products with reason when no match

**Sync Flow**:
1. Fetch products from platform
2. Fetch inventory levels and locations
3. For each variant:
   - Auto-match by SKU and/or barcode
   - Determine mapping status
   - Create or update product
   - Store location information
   - Update master quantities

### 4. Order Import

**File**: `app/api/orders/import/route.ts`

**Features**:
- ✅ Import orders from Shopify
- ✅ Incremental import (only new orders since last sync)
- ✅ Store order details (line items, customer, shipping)
- ✅ Track order status and financial status
- ✅ Link orders to products via SKU

**Order Model**: `models/Order.ts`

Stores:
- Order ID, number, status
- Line items with SKU mapping
- Customer information
- Shipping address
- Total amount and currency

### 5. Unmapped Products API

**File**: `app/api/products/unmapped/route.ts`

**Endpoints**:
- `GET /api/products/unmapped` - List unmapped products
- `PATCH /api/products/unmapped` - Update product mapping (mark as mapped, update SKU/barcode)

**Features**:
- Filter by mapping status (unmapped, pending, mapped, all)
- Returns statistics (total unmapped, pending, mapped)
- Allows manual mapping resolution

### 6. Location Support

**File**: `lib/integrations/shopify.ts`

Added method:
- `getLocations()` - Fetches active inventory locations from Shopify

Locations are stored in platform mappings for each product variant.

## 📊 Data Flow

### Initial Import Process

```
1. User clicks "Sync" button
   ↓
2. Fetch all products from platform
   ↓
3. Fetch inventory levels and locations
   ↓
4. For each product variant:
   ├─ Extract SKU and barcode
   ├─ Auto-match to existing products
   ├─ Determine mapping status
   ├─ Create or update product
   └─ Store platform mapping with location
   ↓
5. Update master quantities
   ↓
6. Save to database
```

### Auto-Matching Process

```
External Product (SKU: "ABC123", Barcode: "1234567890")
   ↓
Search by SKU "ABC123"
   ├─ Found? → Match (High confidence)
   └─ Not found? → Search by barcode "1234567890"
       ├─ Found? → Match (Medium confidence)
       └─ Not found? → Create unmapped product
```

## 🔧 API Endpoints

### Sync Products
```
POST /api/platforms/sync
Body: { platformId, userId, syncType }
```

### Import Orders
```
POST /api/orders/import
Body: { platformId, userId, limit }
Response: { ordersImported, ordersSkipped, ordersFailed }
```

### List Unmapped Products
```
GET /api/products/unmapped?userId=default-user&status=unmapped
Response: { products: [...], stats: { totalUnmapped, totalPending, totalMapped } }
```

### Update Product Mapping
```
PATCH /api/products/unmapped
Body: { productId, userId, centralSku?, barcode?, mappingStatus? }
```

## 📝 Usage Examples

### Sync Products with Auto-Matching

```typescript
// Automatically matches products by SKU/barcode
const response = await fetch('/api/platforms/sync', {
  method: 'POST',
  body: JSON.stringify({
    platformId: '...',
    userId: 'default-user',
    syncType: 'full'
  })
});
```

### Import Orders

```typescript
const response = await fetch('/api/orders/import', {
  method: 'POST',
  body: JSON.stringify({
    platformId: '...',
    userId: 'default-user',
    limit: 100
  })
});

const { ordersImported, ordersSkipped } = await response.json();
```

### List Unmapped Products

```typescript
const response = await fetch('/api/products/unmapped?userId=default-user&status=unmapped');
const { products, stats } = await response.json();

console.log(`Found ${stats.totalUnmapped} unmapped products`);
```

### Resolve Unmapped Product

```typescript
// Mark product as mapped or update SKU
await fetch('/api/products/unmapped', {
  method: 'PATCH',
  body: JSON.stringify({
    productId: '...',
    userId: 'default-user',
    centralSku: 'NEW-SKU-123',
    mappingStatus: 'mapped'
  })
});
```

## 🎯 Mapping Status

### `mapped`
- Product successfully matched to existing central SKU
- Can be used for inventory synchronization
- No action required

### `unmapped`
- No matching product found by SKU or barcode
- Requires manual mapping or SKU assignment
- Shows in unmapped products list

### `pending`
- Product is being processed
- Temporary status during sync

## 📍 Location Information

Each platform mapping now includes:
- `locationId`: Inventory location ID from platform
- `locationName`: Human-readable location name

This allows tracking inventory across multiple locations (warehouses, stores, etc.).

## 🔄 Order Reconciliation

Orders are imported with:
- Line items linked to products via SKU
- Customer and shipping information
- Order status and financial status
- Total amounts and currency

This enables:
- Inventory reconciliation (deduct sold quantities)
- Sales reporting
- Order tracking across platforms

## 🚀 Next Steps (Phase 3)

Phase 2 is complete! Next steps for Phase 3:
- Real-time synchronization via webhooks
- Conflict resolution rules
- Manual mapping UI
- Order reconciliation automation

## 📚 Related Files

- `models/Product.ts` - Product model with mapping status
- `models/Order.ts` - Order model for order import
- `lib/product-matching.ts` - Auto-matching utility
- `app/api/platforms/sync/route.ts` - Enhanced sync logic
- `app/api/orders/import/route.ts` - Order import endpoint
- `app/api/products/unmapped/route.ts` - Unmapped products API
- `lib/integrations/shopify.ts` - Location fetching

## ✅ Testing Checklist

- [x] Products sync with auto-matching
- [x] Unmapped products are tracked
- [x] Location information is stored
- [x] Orders can be imported
- [x] Unmapped products can be resolved
- [x] Mapping status updates correctly

Phase 2 implementation is complete and ready for use! 🎉



