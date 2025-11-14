# Supabase Database Webhooks Setup Guide

This guide shows you how to set up Supabase database webhooks to receive notifications when data changes in your Supabase database.

## What Are Supabase Database Webhooks?

Supabase database webhooks allow you to receive HTTP notifications when data changes occur in your database tables. This is useful for:

- **Real-time notifications** - Get notified when products are updated
- **External integrations** - Sync data to other systems
- **Audit logging** - Track all database changes
- **Automated workflows** - Trigger actions based on data changes

## How It Works

```
Supabase Database → Change Event → Webhook → Your API Endpoint → Custom Logic
```

When data changes in Supabase:
1. Supabase detects the change (INSERT, UPDATE, DELETE)
2. Supabase sends HTTP POST to your webhook endpoint
3. Your API processes the webhook
4. You can trigger custom logic (notifications, syncs, etc.)

## Setup Steps

### Step 1: Create Webhook Endpoint

Your webhook endpoint is already created at:
```
/api/webhooks/supabase
```

**Test the endpoint:**
```bash
curl https://your-domain.com/api/webhooks/supabase
```

Should return:
```json
{
  "status": "ok",
  "message": "Supabase webhook endpoint is accessible"
}
```

### Step 2: Configure Environment Variable (Optional)

For webhook signature verification, add to your `.env`:

```env
SUPABASE_WEBHOOK_SECRET=your-webhook-secret-here
```

**Generate a secret:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 3: Set Up Webhook in Supabase Dashboard

#### Option A: Via Supabase Dashboard (Recommended)

1. **Go to Supabase Dashboard**
   - Visit https://supabase.com/dashboard
   - Select your project

2. **Navigate to Database Webhooks**
   - Go to **Database** → **Webhooks**
   - Click **"Create a new webhook"**

3. **Configure Product Update Webhook**

   - **Name**: `Product Updated`
   - **Table**: `products`
   - **Events**: Select `UPDATE`
   - **HTTP Request**:
     - **Method**: `POST`
     - **URL**: `https://your-domain.com/api/webhooks/supabase`
     - **Headers** (optional):
       ```
       Content-Type: application/json
       Authorization: Bearer YOUR_SECRET_TOKEN
       ```
   - **HTTP Request Body** (optional - customize the payload):
     ```json
     {
       "type": "{{ $body.type }}",
       "table": "{{ $body.table }}",
       "record": {{ $body.record }},
       "old_record": {{ $body.old_record }}
     }
     ```
   - Click **"Create webhook"**

4. **Configure Product Creation Webhook**

   - **Name**: `Product Created`
   - **Table**: `products`
   - **Events**: Select `INSERT`
   - **URL**: `https://your-domain.com/api/webhooks/supabase`
   - Click **"Create webhook"**

5. **Configure Order Webhook** (Optional)

   - **Name**: `Order Created`
   - **Table**: `orders`
   - **Events**: Select `INSERT`
   - **URL**: `https://your-domain.com/api/webhooks/supabase`
   - Click **"Create webhook"**

#### Option B: Via SQL (Advanced)

You can also create webhooks using SQL in Supabase SQL Editor:

```sql
-- Create webhook for product updates
INSERT INTO supabase_functions.webhooks (
  name,
  table_name,
  events,
  http_method,
  http_url,
  http_headers
) VALUES (
  'Product Updated',
  'products',
  ARRAY['UPDATE'],
  'POST',
  'https://your-domain.com/api/webhooks/supabase',
  '{"Content-Type": "application/json"}'::jsonb
);
```

### Step 4: Test the Webhook

1. **Update a product** in your platform or directly in Supabase
2. **Check your server logs** - you should see:
   ```
   📥 Supabase webhook received - starting processing...
   📦 Webhook body received (1234 bytes), event: UPDATE, table: products
   ✅ Product updated: SKU-123 - Product Name
   ✅ Supabase webhook processed successfully
   ```

3. **Check Supabase webhook logs**:
   - Go to Supabase Dashboard → Database → Webhooks
   - Click on your webhook
   - See delivery logs and status

## Webhook Payload Structure

Supabase sends webhooks with the following structure:

### INSERT Event
```json
{
  "type": "INSERT",
  "table": "products",
  "schema": "public",
  "record": {
    "id": "uuid-here",
    "central_sku": "SKU-123",
    "product_name": "Product Name",
    "master_quantity": 50,
    "master_price": 29.99,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z"
  }
}
```

### UPDATE Event
```json
{
  "type": "UPDATE",
  "table": "products",
  "schema": "public",
  "record": {
    "id": "uuid-here",
    "central_sku": "SKU-123",
    "product_name": "Updated Product Name",
    "master_quantity": 45,
    "master_price": 29.99,
    "updated_at": "2024-01-15T10:35:00Z"
  },
  "old_record": {
    "id": "uuid-here",
    "master_quantity": 50,
    "updated_at": "2024-01-15T10:30:00Z"
  }
}
```

### DELETE Event
```json
{
  "type": "DELETE",
  "table": "products",
  "schema": "public",
  "old_record": {
    "id": "uuid-here",
    "central_sku": "SKU-123",
    "product_name": "Product Name"
  }
}
```

## Use Cases

### 1. Real-Time Inventory Alerts

When inventory drops below threshold:

```typescript
// In handleProductWebhook function
if (eventType === 'UPDATE' && record.master_quantity < 10) {
  // Send low stock alert
  await sendLowStockAlert(record);
}
```

### 2. Sync to External Systems

When a product is updated, sync to other platforms:

```typescript
if (eventType === 'UPDATE') {
  // Sync to external inventory system
  await syncToExternalSystem(record);
}
```

### 3. Audit Logging

Log all database changes:

```typescript
await logDatabaseChange({
  table: 'products',
  event: eventType,
  record: record,
  timestamp: new Date(),
});
```

### 4. Notification System

Notify users when important changes occur:

```typescript
if (eventType === 'UPDATE' && record.master_quantity === 0) {
  await notifyOutOfStock(record);
}
```

## Local Development

For local development, you need a tunnel:

### Using ngrok

1. **Start your server:**
   ```bash
   npm run dev
   ```

2. **Start ngrok:**
   ```bash
   ngrok http 3000
   ```

3. **Copy the HTTPS URL:**
   ```
   https://abc123.ngrok-free.app
   ```

4. **Update webhook URL in Supabase:**
   - Use: `https://abc123.ngrok-free.app/api/webhooks/supabase`

5. **Test the webhook:**
   ```bash
   curl https://abc123.ngrok-free.app/api/webhooks/supabase
   ```

## Security

### Webhook Signature Verification

1. **Generate a secret:**
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. **Add to `.env`:**
   ```env
   SUPABASE_WEBHOOK_SECRET=your-secret-here
   ```

3. **Configure in Supabase:**
   - When creating webhook, add header:
     ```
     X-Supabase-Signature: {{ $signature }}
     ```
   - Or use Supabase's built-in signature verification

### Best Practices

1. ✅ **Always use HTTPS** for webhook URLs
2. ✅ **Verify webhook signatures** to prevent unauthorized requests
3. ✅ **Use environment variables** for secrets
4. ✅ **Handle errors gracefully** - return 200 even on errors
5. ✅ **Log all webhook events** for debugging
6. ✅ **Rate limiting** - prevent abuse

## Troubleshooting

### Webhook Not Received?

1. **Check webhook URL is accessible:**
   ```bash
   curl https://your-domain.com/api/webhooks/supabase
   ```

2. **Verify webhook is configured in Supabase:**
   - Go to Supabase Dashboard → Database → Webhooks
   - Check webhook is active and URL is correct

3. **Check server logs:**
   - Look for webhook processing messages
   - Check for errors

4. **Check Supabase webhook logs:**
   - Go to Supabase Dashboard → Database → Webhooks
   - Click on webhook to see delivery logs
   - Check for failed deliveries

### Webhook Returns 500 Error?

1. **Check server logs** for error details
2. **Verify database connection** is working
3. **Check environment variables** are set correctly
4. **Test endpoint manually** with a sample payload

### Webhook Signature Verification Failed?

1. **Verify `SUPABASE_WEBHOOK_SECRET`** is set correctly
2. **Check secret matches** in Supabase webhook configuration
3. **Ensure no extra spaces** in `.env` file

## Monitoring

### Check Webhook Status

**In Supabase:**
- Database → Webhooks → See delivery logs
- Check for failed deliveries
- View webhook statistics

**In Your App:**
- Check server logs for webhook processing
- Look for `✅ Supabase webhook processed successfully`
- Monitor error logs

## Next Steps

1. ✅ Set up webhook in Supabase Dashboard
2. ✅ Test by updating a product
3. ✅ Check server logs for webhook processing
4. ✅ Add custom logic based on your needs
5. ✅ Set up monitoring and alerts

## Example: Complete Webhook Flow

```
1. User updates product in your platform
   ↓
2. Product updated in Supabase database
   ↓
3. Supabase triggers webhook
   ↓
4. Webhook sent to /api/webhooks/supabase
   ↓
5. Your API processes webhook
   ↓
6. Custom logic executed (notifications, syncs, etc.)
   ↓
7. Response sent back to Supabase
```

## Support

- **Supabase Webhook Issues**: Check Supabase Dashboard → Database → Webhooks
- **Code Issues**: Check server logs for error messages
- **Setup Help**: See [SUPABASE_WEBHOOKS_SETUP_GUIDE.md](./SUPABASE_WEBHOOKS_SETUP_GUIDE.md)

