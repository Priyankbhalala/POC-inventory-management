import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { findPlatformsByUser, countPlatforms } from '@/lib/db/platforms';

export async function GET(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { 
          error: 'Supabase not configured',
          details: 'Please configure Supabase environment variables'
        },
        { status: 500 }
      );
    }

    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';

    // Get all platforms from Supabase
    const { data: allPlatformsData, error: allError } = await supabase!
      .from('platforms')
      .select('*')
      .order('created_at', { ascending: false });

    if (allError) throw allError;

    // Get platforms for specific userId
    const userPlatforms = await findPlatformsByUser(userId);

    // Count statistics
    const total = await countPlatforms();
    const forUserId = await countPlatforms(userId);
    
    const { count: shopifyCount } = await supabase!
      .from('platforms')
      .select('*', { count: 'exact', head: true })
      .eq('platform_type', 'shopify');
    
    const { count: woocommerceCount } = await supabase!
      .from('platforms')
      .select('*', { count: 'exact', head: true })
      .eq('platform_type', 'woocommerce');
    
    const { count: ebayCount } = await supabase!
      .from('platforms')
      .select('*', { count: 'exact', head: true })
      .eq('platform_type', 'ebay');
    
    const { count: connectedCount } = await supabase!
      .from('platforms')
      .select('*', { count: 'exact', head: true })
      .eq('is_connected', true);

    const stats = {
      total: total || 0,
      forUserId: forUserId || 0,
      byType: {
        shopify: shopifyCount || 0,
        woocommerce: woocommerceCount || 0,
        ebay: ebayCount || 0,
      },
      connected: connectedCount || 0,
    };

    return NextResponse.json({
      success: true,
      stats,
      allPlatforms: (allPlatformsData || []).map(p => ({
        id: p.id,
        userId: p.user_id,
        platformType: p.platform_type,
        platformName: p.platform_name,
        isConnected: p.is_connected,
        shopDomain: p.shop_domain,
        siteUrl: p.site_url,
        syncStatus: p.sync_status,
        createdAt: p.created_at,
        hasCredentials: !!p.credentials_encrypted,
      })),
      userPlatforms: userPlatforms.map(p => ({
        id: p.id,
        userId: p.userId,
        platformType: p.platformType,
        platformName: p.platformName,
        isConnected: p.isConnected,
        shopDomain: p.shopDomain,
        siteUrl: p.siteUrl,
        syncStatus: p.syncStatus,
        createdAt: p.createdAt,
        hasCredentials: true, // Credentials are always encrypted in Supabase
      })),
      searchUserId: userId,
    });
  } catch (error: any) {
    console.error('Debug platforms error:', error);
    return NextResponse.json(
      { 
        error: error.message || 'Failed to debug platforms',
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}



