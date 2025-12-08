import { supabase } from '@/lib/supabase';
import type { OrderRow, Order, LineItem } from '@/types/database';

// Convert database row to API format
function rowToOrder(row: OrderRow): Order {
  return {
    id: row.id,
    userId: row.user_id,
    platformId: row.platform_id,
    platformType: row.platform_type,
    externalOrderId: row.external_order_id,
    orderNumber: row.order_number || undefined,
    status: row.status,
    financialStatus: row.financial_status || undefined,
    fulfillmentStatus: row.fulfillment_status || undefined,
    totalAmount: row.total_amount,
    currency: row.currency,
    lineItems: row.line_items,
    customerEmail: row.customer_email || undefined,
    customerName: row.customer_name || undefined,
    shippingAddress: row.shipping_address || undefined,
    createdAt: row.created_at,
    syncedAt: row.synced_at,
    updatedAt: row.updated_at,
  };
}

// Find orders by user with pagination
export async function findOrdersByUser(
  userId: string,
  options?: {
    platformId?: string;
    platformType?: 'shopify' | 'woocommerce' | 'ebay';
    page?: number;
    limit?: number;
  }
): Promise<{ orders: Order[]; total: number }> {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  const page = options?.page || 1;
  const limit = options?.limit || 50;
  const skip = (page - 1) * limit;

  let query = supabase
    .from('orders')
    .select('*', { count: 'exact' })
    .eq('user_id', userId);

  if (options?.platformId) {
    query = query.eq('platform_id', options.platformId);
  }
  if (options?.platformType) {
    query = query.eq('platform_type', options.platformType);
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(skip, skip + limit - 1);

  if (error) {
    if (error.code === 'PGRST205') {
      throw new Error(
        'Database tables not found. Please run the SQL schema from supabase/schema.sql in your Supabase SQL Editor. Visit /api/setup/verify for setup instructions.'
      );
    }
    throw error;
  }

  return {
    orders: (data || []).map(rowToOrder),
    total: count || 0,
  };
}

// Find order by external ID
export async function findOrderByExternalId(
  userId: string,
  platformId: string,
  externalOrderId: string
): Promise<OrderRow | null> {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', userId)
    .eq('platform_id', platformId)
    .eq('external_order_id', externalOrderId)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }

  return data as OrderRow | null;
}

// Find most recent order for a platform
export async function findLastOrderByPlatform(
  userId: string,
  platformId: string
): Promise<OrderRow | null> {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', userId)
    .eq('platform_id', platformId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }

  return data as OrderRow | null;
}

// Create order
export async function createOrder(
  userId: string,
  orderData: {
    platformId: string;
    platformType: 'shopify' | 'woocommerce' | 'ebay';
    externalOrderId: string;
    orderNumber?: string;
    status: string;
    financialStatus?: string;
    fulfillmentStatus?: string;
    totalAmount: number;
    currency?: string;
    lineItems: LineItem[];
    customerEmail?: string;
    customerName?: string;
    shippingAddress?: {
      name?: string;
      address1?: string;
      address2?: string;
      city?: string;
      province?: string;
      country?: string;
      zip?: string;
    };
    createdAt: Date;
  }
): Promise<OrderRow> {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  const { data, error } = await supabase
    .from('orders')
    .insert({
      user_id: userId,
      platform_id: orderData.platformId,
      platform_type: orderData.platformType,
      external_order_id: orderData.externalOrderId,
      order_number: orderData.orderNumber || null,
      status: orderData.status,
      financial_status: orderData.financialStatus || null,
      fulfillment_status: orderData.fulfillmentStatus || null,
      total_amount: orderData.totalAmount,
      currency: orderData.currency || 'USD',
      line_items: orderData.lineItems,
      customer_email: orderData.customerEmail || null,
      customer_name: orderData.customerName || null,
      shipping_address: orderData.shippingAddress || null,
      created_at: orderData.createdAt.toISOString(),
      synced_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return data as OrderRow;
}

// Count orders
export async function countOrders(
  userId: string,
  platformId?: string,
  platformType?: 'shopify' | 'woocommerce' | 'ebay'
): Promise<number> {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  let query = supabase.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', userId);

  if (platformId) {
    query = query.eq('platform_id', platformId);
  }
  if (platformType) {
    query = query.eq('platform_type', platformType);
  }

  const { count, error } = await query;

  if (error) throw error;
  return count || 0;
}

