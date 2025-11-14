# Why "Database Tables Not Found" Error?

## The Root Cause

The error **"Could not find the table 'public.platforms' in the schema cache"** happens because:

1. ✅ **Your code is correct** - The migration from MongoDB to Supabase is complete
2. ✅ **Your Supabase connection is working** - The app can connect to Supabase
3. ❌ **The database tables don't exist yet** - You need to create them

## Why This Happens

When you migrate from MongoDB to Supabase:
- **MongoDB**: Creates collections automatically when you first save data
- **Supabase (PostgreSQL)**: Requires you to create tables **before** using them

Think of it like this:
- MongoDB = "Just start writing, we'll create the storage as needed"
- Supabase = "Tell us what structure you want first, then we'll store data"

## The Solution (3 Steps)

### Step 1: Open Supabase SQL Editor
1. Go to https://supabase.com/dashboard
2. Select your project
3. Click **SQL Editor** (left sidebar)
4. Click **New Query**

### Step 2: Run the Schema
1. Open `supabase/schema.sql` in this project
2. Copy **ALL** the contents (Ctrl+A, Ctrl+C)
3. Paste into Supabase SQL Editor
4. Click **Run** (or Ctrl+Enter)

### Step 3: Verify
Visit: `http://localhost:3000/api/setup/verify`

You should see: `"success": true`

## What Gets Created?

The SQL creates 4 tables:
- `platforms` - Your connected stores (Shopify, WooCommerce, eBay)
- `products` - Your product inventory
- `orders` - Order history
- `sync_logs` - Sync operation logs

Plus indexes, foreign keys, and triggers for automatic updates.

### SQL CREATE TABLE Queries

Here are the SQL queries that create each table:

#### 1. Platforms Table
```sql
CREATE TABLE IF NOT EXISTS platforms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  platform_type TEXT NOT NULL CHECK (platform_type IN ('shopify', 'woocommerce', 'ebay')),
  platform_name TEXT NOT NULL,
  is_connected BOOLEAN DEFAULT false,
  credentials_encrypted TEXT NOT NULL,
  shop_domain TEXT,
  site_url TEXT,
  last_sync_at TIMESTAMPTZ,
  sync_status TEXT DEFAULT 'idle' CHECK (sync_status IN ('idle', 'syncing', 'error')),
  sync_error TEXT,
  webhook_url TEXT,
  webhook_secret TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 2. Products Table
```sql
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  central_sku TEXT NOT NULL UNIQUE,
  product_name TEXT NOT NULL,
  description TEXT,
  barcode TEXT,
  mapping_status TEXT DEFAULT 'mapped' CHECK (mapping_status IN ('mapped', 'unmapped', 'pending')),
  unmapped_reason TEXT,
  platform_mappings JSONB DEFAULT '[]'::jsonb,
  master_quantity NUMERIC(10, 2) DEFAULT 0,
  master_price NUMERIC(10, 2) DEFAULT 0,
  sync_rules JSONB DEFAULT '{"masterSource": "central", "conflictResolution": "latest"}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 3. Orders Table
```sql
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  platform_id UUID NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
  platform_type TEXT NOT NULL CHECK (platform_type IN ('shopify', 'woocommerce', 'ebay')),
  external_order_id TEXT NOT NULL,
  order_number TEXT,
  status TEXT NOT NULL,
  financial_status TEXT,
  fulfillment_status TEXT,
  total_amount NUMERIC(10, 2) NOT NULL,
  currency TEXT DEFAULT 'USD',
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  customer_email TEXT,
  customer_name TEXT,
  shipping_address JSONB,
  created_at TIMESTAMPTZ NOT NULL,
  synced_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, platform_id, external_order_id)
);
```

#### 4. Sync Logs Table
```sql
CREATE TABLE IF NOT EXISTS sync_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  platform_id UUID NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
  platform_type TEXT NOT NULL CHECK (platform_type IN ('shopify', 'woocommerce', 'ebay')),
  sync_type TEXT NOT NULL CHECK (sync_type IN ('full', 'incremental', 'webhook')),
  status TEXT NOT NULL CHECK (status IN ('success', 'error', 'partial')),
  items_processed INTEGER DEFAULT 0,
  items_created INTEGER DEFAULT 0,
  items_updated INTEGER DEFAULT 0,
  items_failed INTEGER DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration INTEGER,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

> **Note**: The complete SQL schema with all indexes, foreign keys, and triggers is in `supabase/schema.sql`. Copy and run that entire file in your Supabase SQL Editor.

## After Running the SQL

Once you run the SQL:
- ✅ Tables are created
- ✅ Error messages disappear
- ✅ Your app works normally
- ✅ You can connect platforms and sync products

## Still Confused?

**Simple explanation**: 
- You moved from MongoDB (auto-creates storage) to Supabase (needs you to define storage first)
- Running the SQL is like "telling Supabase what tables you need"
- After that, everything works the same as before

## Quick Checklist

- [ ] Created Supabase project at https://supabase.com
- [ ] Added `NEXT_PUBLIC_SUPABASE_URL` to `.env`
- [ ] Added `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env`
- [ ] Opened Supabase Dashboard → SQL Editor
- [ ] Copied contents of `supabase/schema.sql`
- [ ] Pasted and ran SQL in Supabase
- [ ] Verified at `/api/setup/verify`

Once all checked, the error will be gone! ✅

