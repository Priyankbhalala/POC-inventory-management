import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const SUPABASE_WEBHOOK_SECRET = process.env.SUPABASE_WEBHOOK_SECRET || '';

/**
 * Verify Supabase webhook signature
 * Supabase includes a signature in the X-Supabase-Signature header
 */
function verifySupabaseWebhook(body: string, signature: string): boolean {
  if (!SUPABASE_WEBHOOK_SECRET) {
    console.warn('⚠️  SUPABASE_WEBHOOK_SECRET not set, skipping verification');
    return true; // Skip verification if secret not set
  }

  const hash = crypto
    .createHmac('sha256', SUPABASE_WEBHOOK_SECRET)
    .update(body, 'utf8')
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(hash)
  );
}

// Health check endpoint
export async function GET(request: NextRequest) {
  return NextResponse.json({
    status: 'ok',
    message: 'Supabase webhook endpoint is accessible',
    timestamp: new Date().toISOString(),
  });
}

/**
 * Handle Supabase database webhooks
 * 
 * Supabase sends webhooks when database changes occur:
 * - INSERT: New record created
 * - UPDATE: Record updated
 * - DELETE: Record deleted
 */
export async function POST(request: NextRequest) {
  try {
    console.log('📥 Supabase webhook received - starting processing...');

    // Get webhook signature (if configured)
    const signature = request.headers.get('x-supabase-signature') || '';
    const eventType = request.headers.get('x-supabase-event-type') || '';
    const tableName = request.headers.get('x-supabase-table') || '';

    const body = await request.text();
    console.log(`📦 Webhook body received (${body.length} bytes), event: ${eventType}, table: ${tableName}`);

    // Verify signature if secret is configured
    if (SUPABASE_WEBHOOK_SECRET && signature) {
      if (!verifySupabaseWebhook(body, signature)) {
        console.error('❌ Invalid Supabase webhook signature');
        return NextResponse.json(
          { error: 'Invalid webhook signature' },
          { status: 401 }
        );
      }
    }

    const data = JSON.parse(body);

    // Handle different event types
    console.log(`🔄 Processing ${eventType} event for table: ${tableName}`);

    switch (tableName) {
      case 'products':
        await handleProductWebhook(eventType, data);
        break;

      case 'orders':
        await handleOrderWebhook(eventType, data);
        break;

      case 'platforms':
        await handlePlatformWebhook(eventType, data);
        break;

      case 'sync_logs':
        await handleSyncLogWebhook(eventType, data);
        break;

      default:
        console.log(`ℹ️  Unhandled table: ${tableName}`);
    }

    console.log('✅ Supabase webhook processed successfully');
    return NextResponse.json({ success: true, event: eventType, table: tableName });
  } catch (error: any) {
    console.error('❌ Supabase webhook error:', error);
    console.error('Error stack:', error.stack);

    // Return 200 to acknowledge receipt, even on error
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Webhook processing failed',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  }
}

/**
 * Handle product webhook events
 */
async function handleProductWebhook(eventType: string, data: any) {
  const { record, old_record } = data;

  switch (eventType) {
    case 'INSERT':
      console.log(`✅ Product created: ${record.central_sku} - ${record.product_name}`);
      // You can add custom logic here, e.g.:
      // - Send notification
      // - Sync to external system
      // - Update cache
      break;

    case 'UPDATE':
      console.log(`✅ Product updated: ${record.central_sku} - ${record.product_name}`);
      
      // Check what changed
      if (old_record) {
        if (old_record.master_quantity !== record.master_quantity) {
          console.log(`📊 Inventory changed: ${old_record.master_quantity} → ${record.master_quantity}`);
        }
        if (old_record.master_price !== record.master_price) {
          console.log(`💰 Price changed: ${old_record.master_price} → ${record.master_price}`);
        }
      }
      
      // You can add custom logic here, e.g.:
      // - Notify other platforms
      // - Update external inventory systems
      // - Send alerts for low stock
      break;

    case 'DELETE':
      console.log(`🗑️  Product deleted: ${old_record?.central_sku || 'unknown'}`);
      // You can add custom logic here, e.g.:
      // - Archive the product
      // - Notify stakeholders
      break;
  }
}

/**
 * Handle order webhook events
 */
async function handleOrderWebhook(eventType: string, data: any) {
  const { record, old_record } = data;

  switch (eventType) {
    case 'INSERT':
      console.log(`✅ Order created: ${record.external_order_id} - $${record.total_amount}`);
      // You can add custom logic here, e.g.:
      // - Send order confirmation
      // - Update inventory
      // - Notify fulfillment team
      break;

    case 'UPDATE':
      console.log(`✅ Order updated: ${record.external_order_id}`);
      
      if (old_record) {
        if (old_record.status !== record.status) {
          console.log(`📦 Status changed: ${old_record.status} → ${record.status}`);
        }
      }
      break;

    case 'DELETE':
      console.log(`🗑️  Order deleted: ${old_record?.external_order_id || 'unknown'}`);
      break;
  }
}

/**
 * Handle platform webhook events
 */
async function handlePlatformWebhook(eventType: string, data: any) {
  const { record } = data;

  switch (eventType) {
    case 'INSERT':
      console.log(`✅ Platform connected: ${record.platform_type} - ${record.platform_name}`);
      break;

    case 'UPDATE':
      console.log(`✅ Platform updated: ${record.platform_type} - ${record.platform_name}`);
      break;

    case 'DELETE':
      console.log(`🗑️  Platform disconnected: ${record.platform_type}`);
      break;
  }
}

/**
 * Handle sync log webhook events
 */
async function handleSyncLogWebhook(eventType: string, data: any) {
  const { record } = data;

  switch (eventType) {
    case 'INSERT':
      console.log(`✅ Sync log created: ${record.sync_type} - ${record.status}`);
      break;

    case 'UPDATE':
      if (record.status === 'error') {
        console.error(`❌ Sync failed: ${record.sync_type} - ${record.error_message}`);
      }
      break;
  }
}

