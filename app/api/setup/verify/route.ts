import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

/**
 * Verify that Supabase tables are set up correctly
 * This endpoint helps diagnose setup issues
 */
export async function GET(request: NextRequest) {
  try {
    const checks: Record<string, { exists: boolean; error?: string }> = {};

    // Check platforms table
    try {
      if (!supabase) {
        checks.platforms = {
          exists: false,
          error: 'Supabase client not initialized',
        };
      } else {
        const { error } = await supabase.from('platforms').select('id').limit(1);
        checks.platforms = {
          exists: !error || error.code !== 'PGRST205',
          error: error?.code === 'PGRST205' ? 'Table does not exist' : error?.message,
        };
      }
    } catch (error: any) {
      checks.platforms = {
        exists: false,
        error: error.message,
      };
    }

    // Check products table
    try {
      if (!supabase) {
        checks.products = {
          exists: false,
          error: 'Supabase client not initialized',
        };
      } else {
        const { error } = await supabase.from('products').select('id').limit(1);
        checks.products = {
          exists: !error || error.code !== 'PGRST205',
          error: error?.code === 'PGRST205' ? 'Table does not exist' : error?.message,
        };
      }
    } catch (error: any) {
      checks.products = {
        exists: false,
        error: error.message,
      };
    }

    // Check orders table
    try {
      if (!supabase) {
        checks.orders = {
          exists: false,
          error: 'Supabase client not initialized',
        };
      } else {
        const { error } = await supabase.from('orders').select('id').limit(1);
        checks.orders = {
          exists: !error || error.code !== 'PGRST205',
          error: error?.code === 'PGRST205' ? 'Table does not exist' : error?.message,
        };
      }
    } catch (error: any) {
      checks.orders = {
        exists: false,
        error: error.message,
      };
    }

    // Check sync_logs table
    try {
      if (!supabase) {
        checks.sync_logs = {
          exists: false,
          error: 'Supabase client not initialized',
        };
      } else {
        const { error } = await supabase.from('sync_logs').select('id').limit(1);
        checks.sync_logs = {
          exists: !error || error.code !== 'PGRST205',
          error: error?.code === 'PGRST205' ? 'Table does not exist' : error?.message,
        };
      }
    } catch (error: any) {
      checks.sync_logs = {
        exists: false,
        error: error.message,
      };
    }

    const allExist = Object.values(checks).every((check) => check.exists);

    return NextResponse.json({
      success: allExist,
      checks,
      message: allExist
        ? 'All tables exist and are accessible'
        : 'Some tables are missing. Please run the SQL schema from supabase/schema.sql in your Supabase SQL Editor.',
      setupInstructions: allExist
        ? null
        : {
            step1: 'Go to your Supabase Dashboard',
            step2: 'Navigate to SQL Editor',
            step3: 'Copy the contents of supabase/schema.sql',
            step4: 'Paste and run the SQL in the SQL Editor',
            step5: 'Refresh this endpoint to verify',
          },
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to verify setup',
        message: 'Unable to connect to Supabase. Please check your environment variables.',
      },
      { status: 500 }
    );
  }
}


