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
      })));
    } else {
      console.log('⚠️ No platforms found for userId:', userId);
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

