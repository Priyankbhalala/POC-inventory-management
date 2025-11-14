import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const SHOPIFY_API_KEY = process.env.SHOPIFY_API_KEY;
const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET;
const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';

// Normalize shop domain to ensure correct format
function normalizeShopDomain(shop: string): string {
  if (!shop || !shop.trim()) {
    throw new Error('Shop domain is required');
  }

  // Remove whitespace
  let normalized = shop.trim().toLowerCase();

  // Remove protocol if present
  normalized = normalized.replace(/^https?:\/\//, '');

  // Remove trailing slash
  normalized = normalized.replace(/\/$/, '');

  // Remove .myshopify.com if present (we'll add it back)
  normalized = normalized.replace(/\.myshopify\.com$/, '');

  // Remove any remaining path
  normalized = normalized.split('/')[0];

  // Validate: should only contain alphanumeric, hyphens, and underscores
  if (!/^[a-z0-9\-_]+$/.test(normalized)) {
    throw new Error('Invalid shop domain format. Use only letters, numbers, hyphens, and underscores.');
  }

  // Add .myshopify.com
  return `${normalized}.myshopify.com`;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const shop = searchParams.get('shop');
    const userId = searchParams.get('userId') || 'default-user';

    if (!shop) {
      console.error('❌ Missing shop parameter');
      return NextResponse.redirect(
        `${APP_URL}/dashboard?error=shopify_oauth_failed&details=${encodeURIComponent('Shop domain is required')}`
      );
    }

    if (!SHOPIFY_API_KEY || !SHOPIFY_API_SECRET) {
      console.error('❌ Shopify API credentials not configured');
      return NextResponse.redirect(
        `${APP_URL}/dashboard?error=shopify_oauth_failed&details=${encodeURIComponent('Shopify API credentials not configured. Please check your .env file.')}`
      );
    }

    // Normalize shop domain
    let normalizedShop: string;
    try {
      normalizedShop = normalizeShopDomain(shop);
      console.log('🔧 Shop domain normalized:', { original: shop, normalized: normalizedShop });
    } catch (error: any) {
      console.error('❌ Invalid shop domain:', error.message);
      return NextResponse.redirect(
        `${APP_URL}/dashboard?error=shopify_oauth_failed&details=${encodeURIComponent(error.message)}`
      );
    }

    // Generate state for CSRF protection and include userId
    // Format: {randomHex}:{userId} so we can extract userId in callback
    const randomState = crypto.randomBytes(16).toString('hex');
    const state = `${randomState}:${userId}`;
    
    console.log('🔐 OAuth state generated:', { state, userId, shop: normalizedShop });
    
    // Store state in session/cookie (simplified - in production use proper session management)
    const scopes = 'read_products,write_products,read_orders,read_inventory,write_inventory,read_locations';
    const redirectUri = `${APP_URL}/api/platforms/shopify/callback`;
    
    // Log the redirect URI for debugging
    console.log('🔗 OAuth Redirect URI:', redirectUri);
    console.log('⚠️  Make sure this URL is added to your Shopify app\'s allowed redirect URLs!');
    
    // Build OAuth URL
    const shopDomain = normalizedShop.replace(/\.myshopify\.com$/, '');
    const authUrl = `https://${shopDomain}.myshopify.com/admin/oauth/authorize?` +
      `client_id=${SHOPIFY_API_KEY}&` +
      `scope=${encodeURIComponent(scopes)}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `state=${encodeURIComponent(state)}`;
    
    console.log('🔗 Redirecting to Shopify OAuth:', authUrl);
    
    return NextResponse.redirect(authUrl);
  } catch (error: any) {
    console.error('❌ OAuth error:', error);
    return NextResponse.redirect(
      `${APP_URL}/dashboard?error=shopify_oauth_failed&details=${encodeURIComponent(error.message || 'Unknown error occurred')}`
    );
  }
}

