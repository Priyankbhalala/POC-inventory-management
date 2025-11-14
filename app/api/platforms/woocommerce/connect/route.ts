import { NextRequest, NextResponse } from 'next/server';
import {
  findPlatformByDomain,
  createPlatform,
  updatePlatform,
} from '@/lib/db/platforms';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { siteUrl, consumerKey, consumerSecret, userId = 'default-user' } = body;

    if (!siteUrl || !consumerKey || !consumerSecret) {
      return NextResponse.json(
        { error: 'Missing required fields: siteUrl, consumerKey, consumerSecret' },
        { status: 400 }
      );
    }

    // Validate URL format
    try {
      new URL(siteUrl);
    } catch {
      return NextResponse.json(
        { error: 'Invalid site URL format' },
        { status: 400 }
      );
    }

    // Check if already connected
    const existing = await findPlatformByDomain(userId, 'woocommerce', undefined, siteUrl);
    if (existing && existing.is_connected) {
      return NextResponse.json(
        { error: 'WooCommerce store already connected', platformId: existing.id },
        { status: 400 }
      );
    }

    // Test connection by making a simple API call
    try {
      const testUrl = `${siteUrl.replace(/\/$/, '')}/wp-json/wc/v3/products?per_page=1`;
      const testResponse = await fetch(testUrl, {
        headers: {
          'Authorization': `Basic ${Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64')}`,
        },
      });

      if (!testResponse.ok) {
        return NextResponse.json(
          { error: 'Invalid WooCommerce credentials or API not accessible' },
          { status: 401 }
        );
      }
    } catch (error) {
      return NextResponse.json(
        { error: 'Failed to connect to WooCommerce store. Please check your URL and credentials.' },
        { status: 400 }
      );
    }

    // Check if platform already exists
    const existingPlatform = await findPlatformByDomain(userId, 'woocommerce', undefined, siteUrl);

    let platform;
    if (existingPlatform) {
      console.log('🔄 Updating existing WooCommerce platform:', existingPlatform.id);
      platform = await updatePlatform(existingPlatform.id, {
        credentials: {
          consumerKey,
          consumerSecret,
        siteUrl,
        },
        isConnected: true,
        syncStatus: 'idle',
      });
    } else {
      console.log('➕ Creating new WooCommerce platform for:', siteUrl);
      platform = await createPlatform(
        userId,
        'woocommerce',
        new URL(siteUrl).hostname,
        {
      consumerKey,
      consumerSecret,
      siteUrl,
        },
        {
          siteUrl,
          isConnected: true,
          syncStatus: 'idle',
        }
      );
    }

    console.log('💾 Saving WooCommerce platform to Supabase...');
    console.log('✅ WooCommerce platform saved successfully:', platform.id);

    return NextResponse.json({
      success: true,
      platformId: platform.id,
      message: 'WooCommerce connected successfully',
    });
  } catch (error: any) {
    console.error('WooCommerce connect error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to connect WooCommerce' },
      { status: 500 }
    );
  }
}

