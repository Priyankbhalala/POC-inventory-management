import { NextRequest, NextResponse } from 'next/server';

/**
 * Webhook endpoint verification
 * Helps verify that webhook routes are properly configured
 */
export async function GET(request: NextRequest) {
  const baseUrl = process.env.NEXTAUTH_URL || process.env.TUNNEL_URL || 'http://localhost:3000';
  const cleanBaseUrl = baseUrl.replace(/\/$/, '');

  const endpoints = {
    shopify: {
      url: `${cleanBaseUrl}/api/webhooks/shopify`,
      methods: ['GET', 'POST'],
      description: 'Shopify webhook endpoint',
    },
    supabase: {
      url: `${cleanBaseUrl}/api/webhooks/supabase`,
      methods: ['GET', 'POST'],
      description: 'Supabase webhook endpoint',
    },
    test: {
      url: `${cleanBaseUrl}/api/webhooks/shopify/test`,
      methods: ['GET', 'POST'],
      description: 'Test endpoint for debugging',
    },
  };

  return NextResponse.json({
    status: 'ok',
    message: 'Webhook endpoints verification',
    baseUrl: cleanBaseUrl,
    endpoints,
    environment: {
      NEXTAUTH_URL: process.env.NEXTAUTH_URL || 'not set',
      TUNNEL_URL: process.env.TUNNEL_URL || 'not set',
    },
    timestamp: new Date().toISOString(),
  });
}

