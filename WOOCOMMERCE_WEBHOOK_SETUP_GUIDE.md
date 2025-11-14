# WooCommerce Webhook Setup Guide

This guide explains how to set up webhooks for WooCommerce integration to receive real-time updates when products are created, updated, or deleted.

## Webhook URL

Your WooCommerce webhook URL is:

```
https://your-domain.com/api/webhooks/woocommerce
```

For local development with a tunnel (like ngrok):
```
https://your-tunnel.ngrok.io/api/webhooks/woocommerce
```

## How to Get the Webhook URL

### Method 1: Automatic (Recommended)

The webhook URL is automatically generated based on your environment:

1. **Production**: Uses `NEXTAUTH_URL` environment variable
   ```
   https://your-domain.com/api/webhooks/woocommerce
   ```

2. **Local Development with Tunnel**: Uses `TUNNEL_URL` environment variable
   ```
   https://your-tunnel.ngrok.io/api/webhooks/woocommerce
   ```

3. **Local Development**: Defaults to localhost
   ```
   http://localhost:3000/api/webhooks/woocommerce
   ```

### Method 2: Manual Setup in WooCommerce Admin

1. **Log in to WordPress Admin**
   - Go to your WordPress admin panel
   - Navigate to **WooCommerce** → **Settings** → **Advanced** → **Webhooks**

2. **Create a New Webhook**
   - Click **"Add webhook"** button
   - Fill in the webhook details:
     - **Name**: `Product Updates` (or any name you prefer)
     - **Status**: `Active`
     - **Topic**: Select one of:
       - `Product created`
       - `Product updated`
       - `Product deleted`
     - **Delivery URL**: Enter your webhook URL:
       ```
       https://your-domain.com/api/webhooks/woocommerce
       ```
     - **Secret**: (Optional) Add a secret key for security
     - **API Version**: Select `WP REST API Integration v3`

3. **Save the Webhook**
   - Click **"Save webhook"**
   - Repeat for each event type you want to track

### Method 3: Via WooCommerce REST API

You can also create webhooks programmatically using the WooCommerce REST API:

```bash
POST https://your-store.com/wp-json/wc/v3/webhooks
Authorization: Basic <base64(consumer_key:consumer_secret)>
Content-Type: application/json

{
  "name": "Product Updates",
  "topic": "product.updated",
  "delivery_url": "https://your-domain.com/api/webhooks/woocommerce",
  "status": "active"
}
```

## Supported Webhook Topics

The following WooCommerce webhook topics are supported:

- `product.created` - When a new product is created
- `product.updated` - When a product is updated
- `product.deleted` - When a product is deleted
- `order.created` - When a new order is created (optional)
- `order.updated` - When an order is updated (optional)

## Testing Your Webhook

### 1. Test the Endpoint

Visit the webhook URL in your browser or use curl:

```bash
curl https://your-domain.com/api/webhooks/woocommerce
```

You should receive a JSON response:
```json
{
  "success": true,
  "message": "WooCommerce webhook endpoint is active",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 2. Test with a Webhook Delivery

1. Go to WooCommerce → Settings → Advanced → Webhooks
2. Find your webhook
3. Click **"Send test"** or **"Deliver"**
4. Check your server logs to see if the webhook was received

### 3. Check Webhook Logs

In WooCommerce Admin:
- Go to **WooCommerce** → **Settings** → **Advanced** → **Webhooks**
- Click on your webhook
- Scroll down to see **"Webhook deliveries"**
- Check the status and response for each delivery

## Troubleshooting

### Webhook Not Receiving Data

1. **Check Webhook Status**
   - Ensure the webhook status is set to "Active" in WooCommerce
   - Check if the webhook URL is correct

2. **Check Server Logs**
   - Look for webhook requests in your server logs
   - Check for any error messages

3. **Verify URL Accessibility**
   - Make sure your webhook URL is publicly accessible
   - For local development, use a tunnel service like ngrok

4. **Check SSL Certificate**
   - WooCommerce requires HTTPS for webhook delivery
   - Ensure your domain has a valid SSL certificate

### Common Errors

**Error: "Webhook delivery failed"**
- Check if your webhook endpoint is accessible
- Verify the URL is correct
- Check server logs for error details

**Error: "Invalid webhook signature"**
- If you set a webhook secret, ensure it matches in both places
- Check that the signature verification is working correctly

**Error: "Connection timeout"**
- Ensure your server is running and accessible
- Check firewall settings
- Verify the webhook URL is correct

## Security Best Practices

1. **Use HTTPS**: Always use HTTPS for webhook URLs
2. **Set a Secret**: Add a webhook secret in WooCommerce and verify it in your endpoint
3. **Validate Data**: Always validate incoming webhook data
4. **Rate Limiting**: Implement rate limiting to prevent abuse
5. **Logging**: Log all webhook deliveries for debugging

## Next Steps

After setting up webhooks:

1. **Test the Integration**: Create or update a product in WooCommerce
2. **Check Your Platform**: Verify the changes appear in your platform
3. **Monitor Logs**: Keep an eye on webhook deliveries and logs
4. **Set Up Alerts**: Configure alerts for failed webhook deliveries

## Additional Resources

- [WooCommerce REST API Documentation](https://woocommerce.github.io/woocommerce-rest-api-docs/)
- [WooCommerce Webhooks Documentation](https://woocommerce.com/document/webhooks/)

