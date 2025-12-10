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

    // Extract userId from state (format: userId::hexstring)
    // Use '::' as delimiter to avoid conflicts with userIds that contain dashes (e.g., "default-user")
    let userId = 'default-user';
    if (state && state.includes('::')) {
      // Split by '::' - first part is userId, second part is hex string
      const parts = state.split('::');
      if (parts.length >= 2) {
        userId = parts[0]; // First part is always the userId
        console.log('🔐 Extracted userId from state:', userId);
        console.log('🔐 Full state was:', state.substring(0, 50) + '...');
      } else if (parts.length === 1) {
        // Fallback: if no '::' found, might be old format with '-'
        console.warn('⚠️ State format appears to be old format (using -), attempting to extract...');
        const oldParts = state.split('-');
        if (oldParts.length > 1) {
          // Remove the last part (hex string) and join the rest
          userId = oldParts.slice(0, -1).join('-');
          console.log('🔐 Extracted userId from old format:', userId);
        } else {
          userId = oldParts[0] || 'default-user';
          console.warn('⚠️ Could not extract userId from state, using:', userId);
        }
      }
    } else if (state && state.includes('-')) {
      // Legacy support: old format with '-' delimiter
      console.warn('⚠️ Using legacy state format (with -), consider updating OAuth route');
      const parts = state.split('-');
      if (parts.length > 1) {
        // Remove the last part (hex string) and join the rest
        userId = parts.slice(0, -1).join('-');
        console.log('🔐 Extracted userId from legacy format:', userId);
      } else {
        userId = parts[0] || 'default-user';
      }
    } else {
      console.warn('⚠️ No state parameter or invalid format, using default userId');
    }
    
    // Ensure userId is not empty
    if (!userId || userId.trim() === '') {
      console.warn('⚠️ Extracted userId is empty, using default');
      userId = 'default-user';
    }
    
    console.log('✅ Final userId to use:', userId);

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
      console.log('📋 User ID for platform connection:', userId);

      // Check if platform already exists (any connection status)
      const existingPlatform = await findPlatformByType(userId, 'ebay');

      let platform;
      if (existingPlatform) {
        console.log('🔄 Updating existing eBay platform:', existingPlatform.id);
        try {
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
          console.log('✅ eBay platform updated successfully:', platform.id);
        } catch (dbError: any) {
          console.error('❌ Failed to update platform:', dbError);
          throw new Error(`Failed to update platform in database: ${dbError.message}`);
        }
      } else {
        console.log('➕ Creating new eBay platform for userId:', userId);
        try {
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
          console.log('✅ eBay platform created successfully:', platform.id);
        } catch (dbError: any) {
          console.error('❌ Failed to create platform:', dbError);
          throw new Error(`Failed to save platform to database: ${dbError.message}`);
        }
      }

      // Verify platform was saved correctly
      if (!platform || !platform.id) {
        throw new Error('Platform was not saved correctly - missing platform ID');
      }

      console.log('💾 eBay platform saved to database:', {
        id: platform.id,
        userId: platform.user_id,
        platformType: platform.platform_type,
        isConnected: platform.is_connected,
      });

      // Double-check that the platform can be retrieved from database
      const { findPlatformById } = await import('@/lib/db/platforms');
      const verifiedPlatform = await findPlatformById(platform.id, userId);
      if (!verifiedPlatform) {
        console.error('❌ Platform was saved but cannot be retrieved immediately');
        // Wait a moment and try again (database replication delay)
        await new Promise(resolve => setTimeout(resolve, 500));
        const retryPlatform = await findPlatformById(platform.id, userId);
        if (!retryPlatform) {
          throw new Error('Platform was saved but cannot be verified in database');
        }
        console.log('✅ Platform verified after retry');
      } else {
        console.log('✅ Platform verified in database');
      }

      // Redirect with success message (matching Shopify format)
      const successMessage = encodeURIComponent('eBay account connected successfully! 🎉');
      return NextResponse.redirect(
        `${APP_URL}/dashboard?connected=ebay&platformId=${platform.id}&success=${successMessage}`
      );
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
