import { NextRequest, NextResponse } from 'next/server';
import { findPlatformsByUser, countPlatforms } from '@/lib/db/platforms';

export async function GET(request: NextRequest) {
  try {
    console.log('📋 Fetching platforms...');

    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';
    console.log('🔍 Searching for platforms with userId:', userId);

    // Check total platforms in database (for debugging)
    const totalPlatforms = await countPlatforms();
    console.log(`📊 Total platforms in database: ${totalPlatforms}`);

    const platforms = await findPlatformsByUser(userId);
    console.log(`✅ Found ${platforms.length} platforms for userId: ${userId}`);

    // Log platform details for debugging
    if (platforms.length > 0) {
      console.log('Platforms found:', platforms.map(p => ({
        id: p.id,
        type: p.platformType,
        name: p.platformName,
        connected: p.isConnected,
        userId: p.userId,
      })));
      
      // Specifically check for eBay platforms
      const ebayPlatforms = platforms.filter(p => p.platformType === 'ebay');
      if (ebayPlatforms.length > 0) {
        console.log(`📦 Found ${ebayPlatforms.length} eBay platform(s):`, ebayPlatforms.map(p => ({
          id: p.id,
          name: p.platformName,
          connected: p.isConnected,
        })));
      } else {
        console.log('⚠️ No eBay platforms found in results (but may exist in database)');
      }
    } else {
      console.log('⚠️ No platforms found for userId:', userId);
      // Try to find any eBay platforms in database for debugging
      const { supabase } = await import('@/lib/supabase');
      if (supabase) {
        // Check for eBay platforms with any userId
        const { data: ebayCheck, error: ebayError } = await supabase
          .from('platforms')
          .select('*')
          .eq('platform_type', 'ebay');
        
        if (ebayError) {
          console.error('❌ Error checking for eBay platforms:', ebayError);
        } else if (ebayCheck && ebayCheck.length > 0) {
          console.log('🔍 Found eBay platforms in database but not for this userId:');
          ebayCheck.forEach(p => {
            console.log('  - Platform:', {
              id: p.id,
              userId: p.user_id,
              expectedUserId: userId,
              userIdMatch: p.user_id === userId,
              platformType: p.platform_type,
              platformName: p.platform_name,
              isConnected: p.is_connected,
              createdAt: p.created_at,
            });
            
            // If userId doesn't match, this is the problem!
            if (p.user_id !== userId) {
              console.error(`❌ USERID MISMATCH! Platform saved with userId: "${p.user_id}" but querying for: "${userId}"`);
              console.error('   Solution: Update platform userId or reconnect with correct userId');
            }
          });
        } else {
          console.log('ℹ️ No eBay platforms found in database at all');
        }
        
        // Also check all platforms to see what userIds exist
        const { data: allPlatforms } = await supabase
          .from('platforms')
          .select('user_id, platform_type')
          .order('created_at', { ascending: false })
          .limit(10);
        
        if (allPlatforms && allPlatforms.length > 0) {
          const uniqueUserIds = [...new Set(allPlatforms.map(p => p.user_id))];
          console.log('🔍 Unique userIds found in database:', uniqueUserIds);
          console.log('🔍 Querying with userId:', userId);
          if (!uniqueUserIds.includes(userId)) {
            console.error(`❌ WARNING: Querying with userId "${userId}" but database has platforms with userIds: ${uniqueUserIds.join(', ')}`);
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      platforms: platforms.map((p) => ({
        id: p.id,
        platformType: p.platformType,
        platformName: p.platformName,
        isConnected: p.isConnected,
        shopDomain: p.shopDomain,
        siteUrl: p.siteUrl,
        lastSyncAt: p.lastSyncAt,
        syncStatus: p.syncStatus,
        syncError: p.syncError,
        createdAt: p.createdAt,
      })),
      debug: {
        totalInDatabase: totalPlatforms,
        foundForUserId: platforms.length,
        userId,
      },
    });
  } catch (error: any) {
    console.error('❌ List platforms error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
    return NextResponse.json(
      { 
        error: error.message || 'Failed to list platforms',
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}

