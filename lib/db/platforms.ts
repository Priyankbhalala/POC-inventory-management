import { supabase, isSupabaseConfigured, getSupabaseConfigStatus } from '@/lib/supabase';
import { encrypt, decrypt } from '@/lib/encryption';
import type { PlatformRow, Platform, PlatformType } from '@/types/database';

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
function rowToPlatform(row: PlatformRow): Platform {
  return {
    id: row.id,
    userId: row.user_id,
    platformType: row.platform_type,
    platformName: row.platform_name,
    isConnected: row.is_connected,
    shopDomain: row.shop_domain || undefined,
    siteUrl: row.site_url || undefined,
    lastSyncAt: row.last_sync_at || undefined,
    syncStatus: row.sync_status,
    syncError: row.sync_error || undefined,
    webhookUrl: row.webhook_url || undefined,
    webhookSecret: row.webhook_secret || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Get decrypted credentials
export function getPlatformCredentials(platform: PlatformRow): any {
  try {
    return JSON.parse(decrypt(platform.credentials_encrypted));
  } catch (error) {
    throw new Error('Failed to decrypt credentials');
  }
}

// Find platform by ID
export async function findPlatformById(id: string, userId: string): Promise<PlatformRow | null> {
  checkSupabaseConfig();
  const { data, error } = await supabase!
    .from('platforms')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw error;
  }

  return data as PlatformRow;
}

// Find platforms by user
export async function findPlatformsByUser(userId: string): Promise<Platform[]> {
  checkSupabaseConfig();
  
  const { data, error } = await supabase!
    .from('platforms')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205') {
      throw new Error(
        '❌ Database tables not found!\n\n' +
        'To fix this:\n' +
        '1. Go to your Supabase Dashboard (https://supabase.com/dashboard)\n' +
        '2. Select your project → SQL Editor\n' +
        '3. Copy ALL contents from supabase/schema.sql\n' +
        '4. Paste and Run the SQL\n' +
        '5. Visit /api/setup/verify to confirm\n\n' +
        'See QUICK_FIX_TABLES_ERROR.md for detailed steps.'
      );
    }
    throw error;
  }

  return (data || []).map(rowToPlatform);
}

// Find platform by type and user
export async function findPlatformByType(
  userId: string,
  platformType: PlatformType,
  isConnected?: boolean
): Promise<PlatformRow | null> {
  checkSupabaseConfig();
  let query = supabase!
    .from('platforms')
    .select('*')
    .eq('user_id', userId)
    .eq('platform_type', platformType);

  if (isConnected !== undefined) {
    query = query.eq('is_connected', isConnected);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }

  return data as PlatformRow | null;
}

// Find platform by shop domain or site URL
export async function findPlatformByDomain(
  userId: string,
  platformType: PlatformType,
  shopDomain?: string,
  siteUrl?: string
): Promise<PlatformRow | null> {
  checkSupabaseConfig();
  let query = supabase!
    .from('platforms')
    .select('*')
    .eq('user_id', userId)
    .eq('platform_type', platformType);

  if (shopDomain) {
    query = query.eq('shop_domain', shopDomain);
  } else if (siteUrl) {
    query = query.eq('site_url', siteUrl);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }

  return data as PlatformRow | null;
}

// Create platform
export async function createPlatform(
  userId: string,
  platformType: PlatformType,
  platformName: string,
  credentials: any,
  options?: {
    shopDomain?: string;
    siteUrl?: string;
    isConnected?: boolean;
    syncStatus?: 'idle' | 'syncing' | 'error';
  }
): Promise<PlatformRow> {
  checkSupabaseConfig();
  const { data, error } = await supabase!
    .from('platforms')
    .insert({
      user_id: userId,
      platform_type: platformType,
      platform_name: platformName,
      credentials_encrypted: encrypt(JSON.stringify(credentials)),
      shop_domain: options?.shopDomain || null,
      site_url: options?.siteUrl || null,
      is_connected: options?.isConnected ?? true,
      sync_status: options?.syncStatus || 'idle',
    })
    .select()
    .single();

  if (error) throw error;
  return data as PlatformRow;
}

// Update platform
export async function updatePlatform(
  id: string,
  updates: {
    credentials?: any;
    isConnected?: boolean;
    syncStatus?: 'idle' | 'syncing' | 'error';
    syncError?: string;
    lastSyncAt?: Date;
    webhookUrl?: string;
    webhookSecret?: string;
    [key: string]: any;
  }
): Promise<PlatformRow> {
  const updateData: any = {};

  if (updates.credentials !== undefined) {
    updateData.credentials_encrypted = encrypt(JSON.stringify(updates.credentials));
  }
  if (updates.isConnected !== undefined) {
    updateData.is_connected = updates.isConnected;
  }
  if (updates.syncStatus !== undefined) {
    updateData.sync_status = updates.syncStatus;
  }
  if (updates.syncError !== undefined) {
    updateData.sync_error = updates.syncError;
  }
  if (updates.lastSyncAt !== undefined) {
    updateData.last_sync_at = updates.lastSyncAt.toISOString();
  }
  if (updates.webhookUrl !== undefined) {
    updateData.webhook_url = updates.webhookUrl;
  }
  if (updates.webhookSecret !== undefined) {
    updateData.webhook_secret = updates.webhookSecret;
  }

  checkSupabaseConfig();
  const { data, error } = await supabase!
    .from('platforms')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as PlatformRow;
}

// Count platforms
export async function countPlatforms(userId?: string): Promise<number> {
  checkSupabaseConfig();
  let query = supabase!.from('platforms').select('id', { count: 'exact', head: true });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { count, error } = await query;

  if (error) {
    if (error.code === 'PGRST205') {
      // Table doesn't exist, return 0 instead of throwing
      return 0;
    }
    throw error;
  }
  return count || 0;
}

