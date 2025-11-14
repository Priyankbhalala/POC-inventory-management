import { NextRequest, NextResponse } from 'next/server';
import {
  findPlatformByType,
  findPlatformByDomain,
  createPlatform,
  updatePlatform,
} from '@/lib/db/platforms';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platformType, credentials, shopDomain, siteUrl, userId = 'default-user' } = body;

    if (!platformType || !credentials) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Check if platform already connected
    const existing = await findPlatformByType(userId, platformType, true);

    if (existing) {
      return NextResponse.json(
        { error: 'Platform already connected', platformId: existing.id },
        { status: 400 }
      );
    }

    // Check if platform exists but not connected
    const existingPlatform = await findPlatformByDomain(userId, platformType, shopDomain, siteUrl);

    let platform;
    if (existingPlatform) {
      // Update existing platform
      platform = await updatePlatform(existingPlatform.id, {
        credentials,
        isConnected: true,
        syncStatus: 'idle',
      });
    } else {
      // Create new platform
      platform = await createPlatform(
        userId,
        platformType,
        `${platformType} Store`,
        credentials,
        {
          shopDomain,
          siteUrl,
          isConnected: true,
          syncStatus: 'idle',
        }
      );
    }

    return NextResponse.json({
      success: true,
      platformId: platform.id,
      message: `${platformType} connected successfully`,
    });
  } catch (error: any) {
    console.error('Connect platform error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to connect platform' },
      { status: 500 }
    );
  }
}


