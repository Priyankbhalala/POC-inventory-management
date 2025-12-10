import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const EBAY_APP_ID = process.env.EBAY_APP_ID;
const EBAY_CERT_ID = process.env.EBAY_CERT_ID;
const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';
const EBAY_ENV = process.env.EBAY_ENV || 'sandbox'; // sandbox or production
const EBAY_RUNAME = process.env.EBAY_RUNAME; // Optional: RuName (Redirect URI Name) instead of full URL

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get('userId') || 'default-user';

  // Check if credentials are configured
  if (!EBAY_APP_ID || !EBAY_CERT_ID) {
    console.error('❌ eBay OAuth Error: Missing credentials');
    console.error('EBAY_APP_ID:', EBAY_APP_ID ? 'Set' : 'Missing');
    console.error('EBAY_CERT_ID:', EBAY_CERT_ID ? 'Set' : 'Missing');
    return NextResponse.json(
      { 
        error: 'eBay API credentials not configured',
        details: 'Please set EBAY_APP_ID and EBAY_CERT_ID in your .env file'
      },
      { status: 500 }
    );
  }

  // Generate state for CSRF protection (include userId in state)
  // Use '::' as delimiter to avoid conflicts with userIds that contain dashes (e.g., "default-user")
  const state = `${userId}::${crypto.randomBytes(16).toString('hex')}`;
  
  // Use RuName if provided, otherwise use full URL
  const redirectUri = EBAY_RUNAME || `${APP_URL}/api/platforms/ebay/callback`;
  
  // Scopes - you can customize these based on your app's needs
  // Minimum required for inventory management:
  const scopes = 'https://api.ebay.com/oauth/api_scope/sell.inventory https://api.ebay.com/oauth/api_scope/sell.fulfillment';
  
  const authBaseUrl = EBAY_ENV === 'production'
    ? 'https://auth.ebay.com/oauth2/authorize'
    : 'https://auth.sandbox.ebay.com/oauth2/authorize';
  
  // Log configuration for debugging
  console.log('🔐 eBay OAuth Configuration:');
  console.log('  Environment:', EBAY_ENV);
  console.log('  App ID:', EBAY_APP_ID.substring(0, 10) + '...');
  console.log('  Redirect URI Type:', EBAY_RUNAME ? 'RuName' : 'Full URL');
  console.log('  Redirect URI:', redirectUri);
  console.log('  Auth URL:', authBaseUrl);
  
  const authUrl = `${authBaseUrl}?` +
    `client_id=${EBAY_APP_ID}&` +
    `redirect_uri=${encodeURIComponent(redirectUri)}&` +
    `response_type=code&` +
    `scope=${encodeURIComponent(scopes)}&` +
    `state=${state}`;

  return NextResponse.redirect(authUrl);
}



