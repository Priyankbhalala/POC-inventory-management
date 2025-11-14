-- Supabase Database Schema for Inventory Management Platform
-- Run this SQL in your Supabase SQL Editor to create all tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Platforms table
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

-- Indexes for platforms
CREATE INDEX IF NOT EXISTS idx_platforms_user_id ON platforms(user_id);
CREATE INDEX IF NOT EXISTS idx_platforms_user_type ON platforms(user_id, platform_type);
CREATE INDEX IF NOT EXISTS idx_platforms_connected ON platforms(user_id, is_connected) WHERE is_connected = true;

-- Products table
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

-- Indexes for products
CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_products_central_sku ON products(central_sku);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode) WHERE barcode IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_mapping_status ON products(user_id, mapping_status);
CREATE INDEX IF NOT EXISTS idx_products_platform_mappings ON products USING GIN(platform_mappings);

-- Orders table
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

-- Indexes for orders
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_platform_id ON orders(platform_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_platform_created ON orders(user_id, platform_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user_type_created ON orders(user_id, platform_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_external_id ON orders(external_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_line_items_sku ON orders USING GIN(line_items);

-- Sync logs table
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

-- Indexes for sync logs
CREATE INDEX IF NOT EXISTS idx_sync_logs_user_id ON sync_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_sync_logs_platform_id ON sync_logs(platform_id);
CREATE INDEX IF NOT EXISTS idx_sync_logs_user_started ON sync_logs(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_logs_platform_started ON sync_logs(platform_id, started_at DESC);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers to automatically update updated_at
CREATE TRIGGER update_platforms_updated_at BEFORE UPDATE ON platforms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sync_logs_updated_at BEFORE UPDATE ON sync_logs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


