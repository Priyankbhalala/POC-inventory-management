import { supabase, isSupabaseConfigured, getSupabaseConfigStatus } from '@/lib/supabase';
import type { ProductRow, Product, PlatformMapping } from '@/types/database';

// Helper to check Supabase configuration
function checkSupabaseConfig() {
  if (!isSupabaseConfigured()) {
    const status = getSupabaseConfigStatus();
    throw new Error(
      `Supabase not configured. Missing environment variables: ${status.missing.join(', ')}. ` +
      `Please add them to your .env file. See SUPABASE_SETUP_GUIDE.md for instructions.`
    );
  }
  if (!supabase) {
    throw new Error('Supabase client not initialized. Please check your environment variables.');
  }
}

// Convert database row to API format
function rowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    userId: row.user_id,
    centralSku: row.central_sku,
    productName: row.product_name,
    description: row.description || undefined,
    barcode: row.barcode || undefined,
    mappingStatus: row.mapping_status,
    unmappedReason: row.unmapped_reason || undefined,
    platformMappings: row.platform_mappings || [],
    masterQuantity: Number(row.master_quantity) || 0,
    masterPrice: Number(row.master_price) || 0,
    syncRules: row.sync_rules || {
      masterSource: 'central',
      conflictResolution: 'latest',
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Find product by SKU
export async function findProductBySku(sku: string, userId: string): Promise<ProductRow | null> {
  checkSupabaseConfig();
  
  const { data, error } = await supabase!
    .from('products')
    .select('*')
    .eq('central_sku', sku.trim())
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw error;
  }

  return data as ProductRow | null;
}

// Find product by barcode
export async function findProductByBarcode(barcode: string, userId: string): Promise<ProductRow | null> {
  checkSupabaseConfig();
  
  const { data, error } = await supabase!
    .from('products')
    .select('*')
    .eq('barcode', barcode.trim())
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw error;
  }

  return data as ProductRow | null;
}

// Find product by platform mapping (externalId and variantId)
export async function findProductByPlatformMapping(
  userId: string,
  platformId: string,
  externalId: string,
  variantId?: string
): Promise<ProductRow | null> {
  checkSupabaseConfig();
  
  // Query all products for the user (since JSONB filtering is complex)
  // We'll filter in memory for accuracy
  const { data, error } = await supabase!
    .from('products')
    .select('*')
    .eq('user_id', userId);

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }

  if (!data || data.length === 0) {
    return null;
  }

  // Filter products that have a matching platform mapping
  for (const product of data) {
    const mappings = (product.platform_mappings || []) as PlatformMapping[];
    const match = mappings.find(
      (m) =>
        m.platformId === platformId &&
        m.externalId === externalId &&
        (!variantId || m.variantId === variantId)
    );
    if (match) {
      return product as ProductRow;
    }
  }

  return null;
}

// Count products
export async function countProducts(userId: string, mappingStatus?: 'mapped' | 'unmapped' | 'pending'): Promise<number> {
  checkSupabaseConfig();
  
  let query = supabase!
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (mappingStatus) {
    query = query.eq('mapping_status', mappingStatus);
  }

  const { count, error } = await query;

  if (error) {
    throw error;
  }

  return count || 0;
}

// Find products by user with pagination
export async function findProductsByUser(
  userId: string,
  options: { page?: number; limit?: number } = {}
): Promise<{ products: Product[]; total: number }> {
  checkSupabaseConfig();
  
  const page = options.page || 1;
  const limit = options.limit || 50;
  const offset = (page - 1) * limit;

  // Get total count
  const { count, error: countError } = await supabase!
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (countError) {
    throw countError;
  }

  // Get products with pagination
  const { data, error } = await supabase!
    .from('products')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw error;
  }

  return {
    products: (data || []).map(rowToProduct),
    total: count || 0,
  };
}

// Find product by ID
export async function findProductById(id: string, userId: string): Promise<ProductRow | null> {
  checkSupabaseConfig();
  
  const { data, error } = await supabase!
    .from('products')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw error;
  }

  return data as ProductRow;
}

// Create product
export async function createProduct(
  userId: string,
  productData: {
    centralSku: string;
    productName: string;
    description?: string;
    barcode?: string;
    mappingStatus?: 'mapped' | 'unmapped' | 'pending';
    unmappedReason?: string;
    masterQuantity?: number;
    masterPrice?: number;
    platformMappings?: PlatformMapping[];
    syncRules?: {
      masterSource?: 'central' | 'shopify' | 'woocommerce' | 'ebay';
      conflictResolution?: 'central' | 'latest' | 'highest';
    };
  }
): Promise<ProductRow> {
  checkSupabaseConfig();

  const { data, error } = await supabase!
    .from('products')
    .insert({
      user_id: userId,
      central_sku: productData.centralSku.trim(),
      product_name: productData.productName,
      description: productData.description || null,
      barcode: productData.barcode?.trim() || null,
      mapping_status: productData.mappingStatus || 'mapped',
      unmapped_reason: productData.unmappedReason || null,
      master_quantity: productData.masterQuantity ?? 0,
      master_price: productData.masterPrice ?? 0,
      platform_mappings: productData.platformMappings || [],
      sync_rules: productData.syncRules || {
        masterSource: 'central',
        conflictResolution: 'latest',
      },
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as ProductRow;
}

// Update product
export async function updateProduct(
  id: string,
  productData: {
    productName?: string;
    description?: string;
    barcode?: string;
    mappingStatus?: 'mapped' | 'unmapped' | 'pending';
    unmappedReason?: string;
    masterQuantity?: number;
    masterPrice?: number;
    platformMappings?: PlatformMapping[];
    syncRules?: {
      masterSource?: 'central' | 'shopify' | 'woocommerce' | 'ebay';
      conflictResolution?: 'central' | 'latest' | 'highest';
    };
  }
): Promise<ProductRow> {
  checkSupabaseConfig();

  const updateData: any = {
    updated_at: new Date().toISOString(),
  };

  if (productData.productName !== undefined) {
    updateData.product_name = productData.productName;
  }
  if (productData.description !== undefined) {
    updateData.description = productData.description || null;
  }
  if (productData.barcode !== undefined) {
    updateData.barcode = productData.barcode?.trim() || null;
  }
  if (productData.mappingStatus !== undefined) {
    updateData.mapping_status = productData.mappingStatus;
  }
  if (productData.unmappedReason !== undefined) {
    updateData.unmapped_reason = productData.unmappedReason || null;
  }
  if (productData.masterQuantity !== undefined) {
    updateData.master_quantity = productData.masterQuantity;
  }
  if (productData.masterPrice !== undefined) {
    updateData.master_price = productData.masterPrice;
  }
  if (productData.platformMappings !== undefined) {
    updateData.platform_mappings = productData.platformMappings;
  }
  if (productData.syncRules !== undefined) {
    updateData.sync_rules = productData.syncRules;
  }

  const { data, error } = await supabase!
    .from('products')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as ProductRow;
}

// Upsert product (insert or update)
export async function upsertProduct(
  userId: string,
  productData: {
    centralSku: string;
    productName: string;
    description?: string;
    barcode?: string;
    mappingStatus?: 'mapped' | 'unmapped' | 'pending';
    unmappedReason?: string;
    masterQuantity?: number;
    masterPrice?: number;
    platformMappings?: PlatformMapping[];
    syncRules?: {
      masterSource?: 'central' | 'shopify' | 'woocommerce' | 'ebay';
      conflictResolution?: 'central' | 'latest' | 'highest';
    };
  }
): Promise<ProductRow> {
  checkSupabaseConfig();

  // First, try to find existing product by SKU
  const existing = await findProductBySku(productData.centralSku, userId);

  if (existing) {
    // Update existing product
    return await updateProduct(existing.id, productData);
  } else {
    // Create new product
    return await createProduct(userId, productData);
  }
}

// Delete product
export async function deleteProduct(id: string, userId: string): Promise<void> {
  checkSupabaseConfig();

  const { error } = await supabase!
    .from('products')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}
