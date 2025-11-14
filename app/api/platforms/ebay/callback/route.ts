import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import {
  findPlatformByType,
  createPlatform,
  updatePlatform,
} from '@/lib/db/platforms';

const EBAY_APP_ID = process.env.EBAY_APP_ID;
const EBAY_CERT_ID = process.env.EBAY_CERT_ID;
const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';
const EBAY_ENV = process.env.EBAY_ENV || 'sandbox';
const EBAY_RUNAME = process.env.EBAY_RUNAME; // Optional: RuName (Redirect URI Name) instead of full URL

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const state = searchParams.get('state') || '';
    const error = searchParams.get('error');
    const errorDescription = searchParams.get('error_description');

    // Extract userId from state (format: userId-hexstring)
    const userId = state.includes('-') ? state.split('-')[0] : 'default-user';

    // Handle OAuth errors from eBay
    if (error) {
      console.error('❌ eBay OAuth Error:', error);
      console.error('Error Description:', errorDescription);
      console.error('Full error params:', Object.fromEntries(searchParams.entries()));
      
      let errorMessage = error;
      let userFriendlyMessage = errorDescription || error;
      
      if (error === 'unauthorized_client') {
        errorMessage = 'OAuth client not found. Please check your eBay App ID and ensure the redirect URI matches your eBay app configuration.';
        userFriendlyMessage = errorMessage;
      } else if (error === 'temporarily_unavailable') {
        errorMessage = 'eBay authorization server is temporarily unavailable. This is usually a temporary issue. Please try again in a few minutes.';
        userFriendlyMessage = 'eBay servers are temporarily unavailable. Please wait a few minutes and try again.';
      } else if (errorDescription) {
        errorMessage = errorDescription;
        userFriendlyMessage = errorDescription;
      }
      
      return NextResponse.redirect(
        `${APP_URL}/dashboard?error=ebay_oauth_${error}&details=${encodeURIComponent(userFriendlyMessage)}`
      );
    }

    if (!code) {
      console.error('❌ Missing authorization code');
      return NextResponse.json({ error: 'Missing authorization code' }, { status: 400 });
    }

    // Validate credentials
    if (!EBAY_APP_ID || !EBAY_CERT_ID) {
      console.error('❌ eBay credentials not configured');
      return NextResponse.redirect(
        `${APP_URL}/dashboard?error=ebay_oauth_config&details=${encodeURIComponent('eBay API credentials not configured in environment variables')}`
      );
    }

    // Exchange code for access token
    const tokenBaseUrl = EBAY_ENV === 'production'
      ? 'https://api.ebay.com/identity/v1/oauth2/token'
      : 'https://api.sandbox.ebay.com/identity/v1/oauth2/token';

    const credentials = Buffer.from(`${EBAY_APP_ID}:${EBAY_CERT_ID}`).toString('base64');
    // Use RuName if provided, otherwise use full URL (must match what was used in OAuth request)
    const redirectUri = EBAY_RUNAME || `${APP_URL}/api/platforms/ebay/callback`;

    console.log('🔄 Exchanging authorization code for access token...');
    console.log('  Token URL:', tokenBaseUrl);
    console.log('  Redirect URI Type:', EBAY_RUNAME ? 'RuName' : 'Full URL');
    console.log('  Redirect URI:', redirectUri);
    console.log('  Environment:', EBAY_ENV);

    try {
      const tokenResponse = await axios.post(
        tokenBaseUrl,
        new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': `Basic ${credentials}`,
          },
        }
      );

      const { access_token, refresh_token, expires_in } = tokenResponse.data;
      console.log('✅ Successfully obtained access token');

      // Check if platform already exists
      const existingPlatform = await findPlatformByType(userId, 'ebay', true);

      let platform;
      if (existingPlatform) {
        console.log('🔄 Updating existing eBay platform:', existingPlatform.id);
        platform = await updatePlatform(existingPlatform.id, {
          credentials: {
            accessToken: access_token,
            refreshToken: refresh_token,
            expiresIn: expires_in,
            environment: EBAY_ENV,
          },
          isConnected: true,
          syncStatus: 'idle',
        });
      } else {
        console.log('➕ Creating new eBay platform');
        platform = await createPlatform(
          userId,
          'ebay',
          'eBay Store',
          {
            accessToken: access_token,
            refreshToken: refresh_token,
            expiresIn: expires_in,
            environment: EBAY_ENV,
          },
          {
            isConnected: true,
            syncStatus: 'idle',
          }
        );
      }

      console.log('💾 Saving eBay platform to Supabase...');
      console.log('✅ eBay platform saved successfully:', platform.id);

      return NextResponse.redirect(`${APP_URL}/dashboard?connected=ebay&platformId=${platform.id}`);
    } catch (tokenError: any) {
      console.error('❌ Token exchange failed:', tokenError.response?.data || tokenError.message);
      
      // Provide helpful error messages
      if (tokenError.response?.status === 401) {
        const errorData = tokenError.response?.data;
        if (errorData?.error === 'unauthorized_client') {
          return NextResponse.redirect(
            `${APP_URL}/dashboard?error=ebay_oauth_unauthorized&details=${encodeURIComponent(
              'OAuth client not found. Please verify:\n' +
              '1. Your EBAY_APP_ID is correct\n' +
              '2. Your redirect URI matches: ' + redirectUri + '\n' +
              '3. Your app is configured in eBay Developer Portal\n' +
              '4. You are using the correct environment (sandbox/production)'
            )}`
          );
        }
      }
      
      throw tokenError;
    }
  } catch (error: any) {
    console.error('❌ eBay OAuth error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
    return NextResponse.redirect(`${APP_URL}/dashboard?error=ebay_oauth_failed&details=${encodeURIComponent(error.message || 'Unknown error')}`);
  }
}
