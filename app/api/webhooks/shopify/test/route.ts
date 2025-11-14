import { NextRequest, NextResponse } from 'next/server';

/**
 * Test endpoint to verify webhook route is accessible
 * This helps debug routing issues
 */
export async function GET(request: NextRequest) {
  return NextResponse.json({
    status: 'ok',
    message: 'Webhook test endpoint is accessible',
    path: '/api/webhooks/shopify/test',
    timestamp: new Date().toISOString(),
    headers: Object.fromEntries(request.headers.entries()),
  });
}

export async function POST(request: NextRequest) {
  return NextResponse.json({
    status: 'ok',
    message: 'Webhook test endpoint received POST',
    path: '/api/webhooks/shopify/test',
    timestamp: new Date().toISOString(),
  });
}


