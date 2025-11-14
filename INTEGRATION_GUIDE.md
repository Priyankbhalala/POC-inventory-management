# Step-by-Step Integration Guide

This guide explains how to integrate and connect Shopify, WooCommerce, and eBay to your inventory management platform.

## Overview

Your platform allows you to:
1. Connect multiple e-commerce platforms (Shopify, WooCommerce, eBay)
2. Sync inventory from all platforms to a central database
3. Map products by SKU across platforms
4. Monitor sync status and view audit logs
5. Receive real-time updates via webhooks

## Architecture

```
┌─────────────────┐
│   Your Platform │
│   (Next.js App) │
└────────┬────────┘
         │
    ┌────┴────┬──────────┬─────────┐
    │         │          │         │
┌───▼───┐ ┌──▼──┐  ┌────▼───┐  ┌──▼──┐
│Shopify│ │ Woo │  │  eBay  │  │Mongo│
│       │ │Commerce│ │        │  │  DB │
└───────┘ └──────┘  └────────┘  └─────┘
```

## Integration Flow

### Phase 1: Platform Connection

#### Step 1: Shopify Integration

**1.1 Create Shopify App**
- Go to https://partners.shopify.com/
- Create a new app
- Set redirect URL: `http://localhost:3000/api/platforms/shopify/callback`
- Request scopes: `read_products`, `write_products`, `read_orders`, `read_inventory`, `write_inventory`
- Copy API Key and Secret to `.env`

**1.2 Connect Store**
- User clicks "Connect Shopify" button
- Enters store domain (e.g., `your-store.myshopify.com`)
- Redirected to Shopify OAuth page
- User authorizes the app
- Shopify redirects back with authorization code
- Your app exchanges code for access token
- Token is encrypted and stored in MongoDB

**1.3 Initial Sync**
- After connection, user clicks "Sync" button
- System fetches all products from Shopify
- Products are mapped by SKU
- Creates/updates products in central database

**1.4 Webhook Setup (Optional)**
- System can register webhooks for real-time updates
- Webhooks handle: `products/update`, `products/create`, `inventory_levels/update`
- Webhook URL: `http://your-domain.com/api/webhooks/shopify`

#### Step 2: WooCommerce Integration

**2.1 Generate API Keys**
- User goes to WooCommerce → Settings → Advanced → REST API
- Creates new API key with Read/Write permissions
- Copies Consumer Key and Consumer Secret

**2.2 Connect Store**
- User clicks "Connect WooCommerce" button
- Enters:
  - Store URL (e.g., `https://yourstore.com`)
  - Consumer Key
  - Consumer Secret
- System validates credentials by making test API call
- Credentials are encrypted and stored in MongoDB

**2.3 Initial Sync**
- User clicks "Sync" button
- System fetches all products via WooCommerce REST API
- Products mapped by SKU
- Creates/updates in central database

**2.4 Webhook Setup (Future)**
- WooCommerce webhooks can be configured manually in WooCommerce settings
- Webhook URL: `http://your-domain.com/api/webhooks/woocommerce`

#### Step 3: eBay Integration

**3.1 Create eBay Application**
- Go to https://developer.ebay.com/
- Create new application
- Set redirect URI: `http://localhost:3000/api/platforms/ebay/callback`
- Request scopes: `sell.inventory`, `sell.fulfillment`
- Copy App ID, Dev ID, Cert ID to `.env`

**3.2 Connect Account**
- User clicks "Connect eBay" button
- Redirected to eBay OAuth page
- User authorizes the app
- eBay redirects back with authorization code
- System exchanges code for access token
- Token (with refresh token) encrypted and stored

**3.3 Initial Sync**
- User clicks "Sync" button
- System fetches inventory items via eBay Sell API
- Items mapped by SKU
- Creates/updates in central database

## Phase 2: Product Mapping

### Automatic SKU Matching

When syncing products:
1. System extracts SKU from each platform
2. Searches for existing product with matching SKU
3. If found: Updates platform mapping
4. If not found: Creates new product with central SKU

### Product Structure

```typescript
{
  centralSku: "PROD-001",
  productName: "Example Product",
  platformMappings: [
    {
      platformId: "shopify-platform-id",
      platformType: "shopify",
      externalId: "123456",
      externalSku: "PROD-001",
      price: 29.99,
      quantity: 100
    },
    {
      platformId: "woocommerce-platform-id",
      platformType: "woocommerce",
      externalId: "789",
      externalSku: "PROD-001",
      price: 29.99,
      quantity: 50
    }
  ],
  masterQuantity: 150, // Sum of all platforms
  masterPrice: 29.99
}
```

## Phase 3: Real-time Synchronization

### Webhook Processing

**Shopify Webhooks:**
- `products/update` → Updates product in central DB
- `products/create` → Creates new product mapping
- `inventory_levels/update` → Updates quantity

**Processing Flow:**
1. Webhook received at `/api/webhooks/shopify`
2. HMAC signature verified
3. Platform identified by shop domain
4. Product updated in central database
5. Master quantities recalculated

### Polling (Fallback)

If webhooks unavailable:
- System can poll platforms at intervals
- Checks for changes since last sync
- Updates only changed products

## Phase 4: Conflict Resolution

### Sync Rules

Each product can have sync rules:
- **Master Source**: Which platform is source of truth
  - `central`: Your platform is master
  - `shopify`: Shopify is master
  - `woocommerce`: WooCommerce is master
  - `ebay`: eBay is master

- **Conflict Resolution**: How to handle conflicts
  - `central`: Always use central platform value
  - `latest`: Use most recently updated value
  - `highest`: Use highest quantity/price

### Example Conflict Scenario

Product exists on:
- Shopify: Quantity = 100, Price = $29.99
- WooCommerce: Quantity = 50, Price = $27.99
- eBay: Quantity = 25, Price = $31.99

With rule `masterSource: 'central'`:
- Central platform values override all
- Updates pushed to all platforms

With rule `conflictResolution: 'latest'`:
- Most recent update wins
- Other platforms updated to match

## Phase 5: Monitoring & Logging

### Sync Logs

Every sync operation creates a log entry:
```typescript
{
  platformId: "...",
  syncType: "full" | "incremental" | "webhook",
  status: "success" | "error" | "partial",
  itemsProcessed: 150,
  itemsCreated: 10,
  itemsUpdated: 140,
  itemsFailed: 0,
  startedAt: "2024-01-15T10:00:00Z",
  completedAt: "2024-01-15T10:02:30Z",
  duration: 150000 // milliseconds
}
```

### Dashboard Display

- Real-time sync status per platform
- Last sync timestamp
- Error messages if sync fails
- Quick sync button for manual trigger

## Security Considerations

### Credential Storage

1. **Encryption**: All credentials encrypted with AES-256-GCM
2. **Key Management**: Encryption key stored in environment variable
3. **Access Control**: Credentials only decrypted when needed for API calls

### OAuth Security

1. **State Parameter**: CSRF protection in OAuth flows
2. **HMAC Verification**: Webhook signatures verified
3. **Token Refresh**: eBay tokens refreshed automatically
4. **Scope Limitation**: Request only necessary API scopes

### API Security

1. **Rate Limiting**: Respect platform rate limits
2. **Error Handling**: Don't expose sensitive data in errors
3. **HTTPS Only**: All API calls over HTTPS in production

## Testing the Integration

### Test Checklist

- [ ] Shopify OAuth flow works
- [ ] WooCommerce API connection validates
- [ ] eBay OAuth flow works
- [ ] Initial sync fetches all products
- [ ] Products mapped correctly by SKU
- [ ] Webhooks process updates
- [ ] Sync logs record operations
- [ ] Error handling works correctly
- [ ] Credentials encrypted in database

### Test Data

Use test stores/accounts:
- Shopify: Development store
- WooCommerce: Local test site
- eBay: Sandbox environment

## Troubleshooting

### Common Issues

**1. OAuth Redirect Fails**
- Check redirect URI matches exactly
- Verify API credentials in `.env`
- Check CORS settings

**2. Sync Returns No Products**
- Verify API credentials are valid
- Check user has proper permissions
- Review API rate limits

**3. Webhooks Not Received**
- Verify webhook URL is publicly accessible
- Check HMAC secret matches
- Review webhook registration

**4. Products Not Mapping**
- Ensure SKUs match exactly
- Check for whitespace/formatting differences
- Review sync logs for errors

## Next Steps

After basic integration:

1. **Bidirectional Sync**: Update platforms from central inventory
2. **Advanced Mapping**: Manual SKU mapping UI
3. **Scheduled Syncs**: Automatic periodic synchronization
4. **Multi-User Support**: User authentication and isolation
5. **Analytics**: Inventory trends and forecasting
6. **Notifications**: Email alerts for low stock/sync errors

## API Endpoints Reference

### Platform Management
- `POST /api/platforms/connect` - Connect platform
- `GET /api/platforms/list` - List connected platforms
- `GET /api/platforms/shopify/oauth` - Start Shopify OAuth
- `GET /api/platforms/ebay/oauth` - Start eBay OAuth
- `POST /api/platforms/woocommerce/connect` - Connect WooCommerce

### Synchronization
- `POST /api/platforms/sync` - Trigger sync
- `GET /api/sync-logs/list` - View sync logs

### Products
- `GET /api/products/list` - List products

### Webhooks
- `POST /api/webhooks/shopify` - Shopify webhook handler

## Support

For integration issues:
1. Check sync logs in dashboard
2. Review browser console for errors
3. Verify API credentials
4. Check MongoDB connection
5. Review platform API documentation



