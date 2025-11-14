import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import crypto from 'crypto';
import {
  findPlatformByDomain,
  createPlatform,
  updatePlatform,
} from '@/lib/db/platforms';

const SHOPIFY_API_KEY = process.env.SHOPIFY_API_KEY;
const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET;
const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';

function verifyHmac(query: URLSearchParams): boolean {
  const hmac = query.get('hmac');
  if (!hmac) return false;

  query.delete('hmac');
  const sortedQuery = Array.from(query.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  const calculatedHmac = crypto
    .createHmac('sha256', SHOPIFY_API_SECRET!)
    .update(sortedQuery)
    .digest('hex');

  return calculatedHmac === hmac;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    
    // Log the callback URL for debugging
    const callbackUrl = request.url.split('?')[0];
    console.log('📥 Shopify OAuth callback received at:', callbackUrl);
    console.log('⚠️  This URL must match one of the redirect URLs in your Shopify app settings!');
    
    if (!verifyHmac(searchParams)) {
      console.error('❌ HMAC verification failed - invalid signature');
      return NextResponse.redirect(`${APP_URL}/dashboard?error=shopify_oauth_failed&details=${encodeURIComponent('Invalid OAuth signature. Please ensure your redirect URL matches exactly in Shopify app settings.')}`);
    }

    const code = searchParams.get('code');
    const shop = searchParams.get('shop');
    const stateParam = searchParams.get('state') || '';
    
    // Extract userId from state parameter (format: {randomHex}:{userId})
    let userId = 'default-user';
    if (stateParam && stateParam.includes(':')) {
      const parts = stateParam.split(':');
      if (parts.length >= 2) {
        userId = parts.slice(1).join(':'); // In case userId contains ':'
      }
    } else if (stateParam) {
      // Fallback: if no colon, treat entire state as userId (backward compatibility)
      userId = stateParam;
    }
    
    console.log('🔐 OAuth callback received:', { code: code ? 'present' : 'missing', shop, stateParam, extractedUserId: userId });

    if (!code || !shop) {
      const callbackUrl = request.url.split('?')[0];
      const errorMsg = !code && !shop 
        ? 'Missing authorization code and shop domain. Check if redirect URL matches Shopify app settings.'
        : !code 
          ? 'Missing authorization code. Check if redirect URL matches Shopify app settings.'
          : 'Missing shop domain.';
      console.error('❌ OAuth callback error:', errorMsg);
      console.error('⚠️  Current callback URL:', callbackUrl);
      console.error('⚠️  Make sure this exact URL is in your Shopify app\'s allowed redirect URLs!');
      return NextResponse.redirect(`${APP_URL}/dashboard?error=shopify_oauth_failed&details=${encodeURIComponent(errorMsg + ' Current redirect URL: ' + callbackUrl)}`);
    }

    // Exchange code for access token
    const tokenResponse = await axios.post(
      `https://${shop.replace(/\.myshopify\.com$/, '')}.myshopify.com/admin/oauth/access_token`,
      {
        client_id: SHOPIFY_API_KEY,
        client_secret: SHOPIFY_API_SECRET,
        code,
      }
    );

    const accessToken = tokenResponse.data.access_token;
    const shopDomain = shop.replace(/\.myshopify\.com$/, '');

    console.log('✅ Connecting to Supabase...');

    // Check if platform already exists
    const existingPlatform = await findPlatformByDomain(userId, 'shopify', shopDomain);

    let platform;
    if (existingPlatform) {
      console.log('🔄 Updating existing platform:', existingPlatform.id);
      platform = await updatePlatform(existingPlatform.id, {
        credentials: {
          accessToken,
          shop: shopDomain,
        },
        isConnected: true,
        syncStatus: 'idle',
      });
    } else {
      console.log('➕ Creating new platform for:', shopDomain);
      platform = await createPlatform(
        userId,
        'shopify',
        `${shopDomain} Store`,
        {
          accessToken,
          shop: shopDomain,
        },
        {
          shopDomain,
          isConnected: true,
          syncStatus: 'idle',
        }
      );
    }

    console.log('💾 Saving platform to Supabase...');
    console.log('📋 Platform data before save:', {
      userId: platform.user_id,
      platformType: platform.platform_type,
      shopDomain: platform.shop_domain,
      isConnected: platform.is_connected,
      platformName: platform.platform_name,
    });
    
    const savedPlatformId = platform.id;
    console.log('✅ Platform saved successfully:', savedPlatformId);

    // Redirect to dashboard with success message
    const successMessage = encodeURIComponent(`Shopify store "${shopDomain}" connected successfully! 🎉`);
    return NextResponse.redirect(`${APP_URL}/dashboard?connected=shopify&platformId=${platform.id}&success=${successMessage}`);
  } catch (error: any) {
    console.error('❌ Shopify OAuth error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
    return NextResponse.redirect(`${APP_URL}/dashboard?error=shopify_oauth_failed&details=${encodeURIComponent(error.message || 'Unknown error')}`);
  }
}

