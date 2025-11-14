'use client';

import { createClient } from '@supabase/supabase-js';

/**
 * Client-side Supabase client for real-time subscriptions
 * This is separate from the server-side client to ensure it works in the browser
 */
export function createSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('⚠️ Supabase not configured for client-side. Missing:', {
      url: !supabaseUrl ? 'NEXT_PUBLIC_SUPABASE_URL' : null,
      key: !supabaseAnonKey ? 'NEXT_PUBLIC_SUPABASE_ANON_KEY' : null,
    });
    return null;
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
}


