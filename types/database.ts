// Database types for Supabase

export type PlatformType = 'shopify' | 'woocommerce' | 'ebay';
export type SyncStatus = 'idle' | 'syncing' | 'error';
export type MappingStatus = 'mapped' | 'unmapped' | 'pending';
export type SyncType = 'full' | 'incremental' | 'webhook';
export type SyncLogStatus = 'success' | 'error' | 'partial';

export interface PlatformMapping {
  platformId: string;
  platformType: PlatformType;
  externalId: string;
  externalSku: string;
  variantId?: string;
  price: number;
  quantity: number;
  locationId?: string;
  locationName?: string;
  lastSyncedAt: string;
}

export interface SyncRules {
  masterSource: 'central' | 'shopify' | 'woocommerce' | 'ebay';
  conflictResolution: 'central' | 'latest' | 'highest';
}

export interface ShippingAddress {
  name?: string;
  address1?: string;
  address2?: string;
  city?: string;
  province?: string;
  country?: string;
  zip?: string;
}

export interface LineItem {
  externalProductId: string;
  externalVariantId?: string;
  sku: string;
  productName: string;
  quantity: number;
  price: number;
  totalPrice: number;
}

// Database row types (as they come from Supabase)
export interface PlatformRow {
  id: string;
  user_id: string;
  platform_type: PlatformType;
  platform_name: string;
  is_connected: boolean;
  credentials_encrypted: string;
  shop_domain?: string | null;
  site_url?: string | null;
  last_sync_at?: string | null;
  sync_status: SyncStatus;
  sync_error?: string | null;
  webhook_url?: string | null;
  webhook_secret?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductRow {
  id: string;
  user_id: string;
  central_sku: string;
  product_name: string;
  description?: string | null;
  barcode?: string | null;
  mapping_status: MappingStatus;
  unmapped_reason?: string | null;
  platform_mappings: PlatformMapping[];
  master_quantity: number;
  master_price: number;
  sync_rules: SyncRules;
  created_at: string;
  updated_at: string;
}

export interface OrderRow {
  id: string;
  user_id: string;
  platform_id: string;
  platform_type: PlatformType;
  external_order_id: string;
  order_number?: string | null;
  status: string;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  total_amount: number;
  currency: string;
  line_items: LineItem[];
  customer_email?: string | null;
  customer_name?: string | null;
  shipping_address?: ShippingAddress | null;
  created_at: string;
  synced_at: string;
  updated_at: string;
}

export interface SyncLogRow {
  id: string;
  user_id: string;
  platform_id: string;
  platform_type: PlatformType;
  sync_type: SyncType;
  status: SyncLogStatus;
  items_processed: number;
  items_created: number;
  items_updated: number;
  items_failed: number;
  error_message?: string | null;
  started_at: string;
  completed_at?: string | null;
  duration?: number | null;
  metadata?: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

// API response types (camelCase for frontend)
export interface Platform {
  id: string;
  userId: string;
  platformType: PlatformType;
  platformName: string;
  isConnected: boolean;
  shopDomain?: string;
  siteUrl?: string;
  lastSyncAt?: string;
  syncStatus: SyncStatus;
  syncError?: string;
  webhookUrl?: string;
  webhookSecret?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  userId: string;
  centralSku: string;
  productName: string;
  description?: string;
  barcode?: string;
  mappingStatus: MappingStatus;
  unmappedReason?: string;
  platformMappings: PlatformMapping[];
  masterQuantity: number;
  masterPrice: number;
  syncRules: SyncRules;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  userId: string;
  platformId: string;
  platformType: PlatformType;
  externalOrderId: string;
  orderNumber?: string;
  status: string;
  financialStatus?: string;
  fulfillmentStatus?: string;
  totalAmount: number;
  currency: string;
  lineItems: LineItem[];
  customerEmail?: string;
  customerName?: string;
  shippingAddress?: ShippingAddress;
  createdAt: string;
  syncedAt: string;
  updatedAt: string;
}

export interface SyncLog {
  id: string;
  userId: string;
  platformId: string;
  platformType: PlatformType;
  syncType: SyncType;
  status: SyncLogStatus;
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsFailed: number;
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
  duration?: number;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}


