import { supabase } from '@/lib/supabase';
import type { SyncLogRow, SyncLog } from '@/types/database';

// Convert database row to API format
function rowToSyncLog(row: SyncLogRow): SyncLog {
  return {
    id: row.id,
    userId: row.user_id,
    platformId: row.platform_id,
    platformType: row.platform_type,
    syncType: row.sync_type,
    status: row.status,
    itemsProcessed: row.items_processed,
    itemsCreated: row.items_created,
    itemsUpdated: row.items_updated,
    itemsFailed: row.items_failed,
    errorMessage: row.error_message || undefined,
    startedAt: row.started_at,
    completedAt: row.completed_at || undefined,
    duration: row.duration || undefined,
    metadata: row.metadata || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Find sync logs by user
export async function findSyncLogsByUser(
  userId: string,
  options?: {
    platformId?: string;
    limit?: number;
  }
): Promise<SyncLog[]> {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  let query = supabase
    .from('sync_logs')
    .select('*')
    .eq('user_id', userId);

  if (options?.platformId) {
    query = query.eq('platform_id', options.platformId);
  }

  const { data, error } = await query
    .order('started_at', { ascending: false })
    .limit(options?.limit || 20);

  if (error) {
    if (error.code === 'PGRST205') {
      throw new Error(
        'Database tables not found. Please run the SQL schema from supabase/schema.sql in your Supabase SQL Editor. Visit /api/setup/verify for setup instructions.'
      );
    }
    throw error;
  }

  return (data || []).map(rowToSyncLog);
}

// Create sync log
export async function createSyncLog(
  userId: string,
  logData: {
    platformId: string;
    platformType: 'shopify' | 'woocommerce' | 'ebay';
    syncType: 'full' | 'incremental' | 'webhook';
    status: 'success' | 'error' | 'partial';
    itemsProcessed?: number;
    itemsCreated?: number;
    itemsUpdated?: number;
    itemsFailed?: number;
    errorMessage?: string;
    startedAt?: Date;
    completedAt?: Date;
    duration?: number;
    metadata?: Record<string, any>;
  }
): Promise<SyncLogRow> {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  const { data, error } = await supabase
    .from('sync_logs')
    .insert({
      user_id: userId,
      platform_id: logData.platformId,
      platform_type: logData.platformType,
      sync_type: logData.syncType,
      status: logData.status,
      items_processed: logData.itemsProcessed || 0,
      items_created: logData.itemsCreated || 0,
      items_updated: logData.itemsUpdated || 0,
      items_failed: logData.itemsFailed || 0,
      error_message: logData.errorMessage || null,
      started_at: logData.startedAt?.toISOString() || new Date().toISOString(),
      completed_at: logData.completedAt?.toISOString() || null,
      duration: logData.duration || null,
      metadata: logData.metadata || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data as SyncLogRow;
}

// Update sync log
export async function updateSyncLog(
  id: string,
  updates: {
    status?: 'success' | 'error' | 'partial';
    itemsProcessed?: number;
    itemsCreated?: number;
    itemsUpdated?: number;
    itemsFailed?: number;
    errorMessage?: string;
    completedAt?: Date;
    duration?: number;
    metadata?: Record<string, any>;
  }
): Promise<SyncLogRow> {
  const updateData: any = {};

  if (updates.status !== undefined) updateData.status = updates.status;
  if (updates.itemsProcessed !== undefined) updateData.items_processed = updates.itemsProcessed;
  if (updates.itemsCreated !== undefined) updateData.items_created = updates.itemsCreated;
  if (updates.itemsUpdated !== undefined) updateData.items_updated = updates.itemsUpdated;
  if (updates.itemsFailed !== undefined) updateData.items_failed = updates.itemsFailed;
  if (updates.errorMessage !== undefined) updateData.error_message = updates.errorMessage;
  if (updates.completedAt !== undefined) updateData.completed_at = updates.completedAt.toISOString();
  if (updates.duration !== undefined) updateData.duration = updates.duration;
  if (updates.metadata !== undefined) updateData.metadata = updates.metadata;

  if (!supabase) {
    throw new Error('Supabase client is not configured. Please check your environment variables.');
  }

  const { data, error } = await supabase
    .from('sync_logs')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as SyncLogRow;
}

