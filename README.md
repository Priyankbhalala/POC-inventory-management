# Multi-Platform Inventory Management System

A comprehensive inventory management platform that connects and synchronizes inventory across **Shopify**, **WooCommerce**, and **eBay** from a single dashboard.

## Features

- ✅ **Multi-Platform Integration**: Connect Shopify, WooCommerce, and eBay stores
- ✅ **OAuth Authentication**: Secure OAuth flows for Shopify and eBay
- ✅ **API Key Authentication**: WooCommerce integration via REST API keys
- ✅ **Real-time Sync**: Initial import and manual sync capabilities
- ✅ **Webhook Support**: Real-time updates via webhooks (Shopify)
- ✅ **Product Mapping**: Central SKU mapping across all platforms
- ✅ **Encrypted Credentials**: Secure storage of platform credentials
- ✅ **Sync Logging**: Comprehensive audit logs for all sync operations
- ✅ **Conflict Resolution**: Configurable sync rules and conflict resolution

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: MongoDB with Mongoose
- **Encryption**: AES-256-GCM for credential storage
- **APIs**: Shopify Admin API, WooCommerce REST API, eBay Sell API

## Prerequisites

- Node.js 18+ and npm/yarn
- MongoDB database (local or cloud)
- API credentials for each platform you want to connect

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd poc-demo
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```

   Required environment variables:
   ```env
   # MongoDB Connection
   MONGODB_URI=mongodb://localhost:27017/inventory-management
   
   # Encryption Key (generate a 32-byte key)
   ENCRYPTION_KEY=your-32-byte-encryption-key-here
   
   # Shopify OAuth
   SHOPIFY_API_KEY=your-shopify-api-key
   SHOPIFY_API_SECRET=your-shopify-api-secret
   
   # eBay OAuth
   EBAY_APP_ID=your-ebay-app-id
   EBAY_DEV_ID=your-ebay-dev-id
   EBAY_CERT_ID=your-ebay-cert-id
   EBAY_ENV=sandbox  # or 'production'
   
   # Application URL
   NEXTAUTH_URL=http://localhost:3000
   ```

4. **Generate Encryption Key**
   
   Generate a secure 32-byte key for credential encryption:
   ```bash
   npm run generate-key
   ```
   
   Or manually:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   
   Copy the generated key to your `.env` file as `ENCRYPTION_KEY`.

5. **Start the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Platform Setup Instructions

### Shopify Setup

1. **Create a Shopify App**
   - Go to [Shopify Partners](https://partners.shopify.com/)
   - Create a new app
   - Set the redirect URL to: `http://localhost:3000/api/platforms/shopify/callback`
   - Request scopes: `read_products`, `write_products`, `read_orders`, `read_inventory`, `write_inventory`
   - Copy the API Key and API Secret to your `.env` file

2. **Connect a Store**
   - Click "Connect Shopify" on the dashboard
   - Enter your store domain (e.g., `your-store.myshopify.com`)
   - Authorize the app when redirected

### WooCommerce Setup

1. **Generate API Keys**
   - Go to WooCommerce → Settings → Advanced → REST API
   - Click "Add key"
   - Set description: "Inventory Management"
   - Set permissions to "Read/Write"
   - Copy the Consumer Key and Consumer Secret

2. **Connect a Store**
   - Click "Connect WooCommerce" on the dashboard
   - Enter your store URL (e.g., `https://yourstore.com`)
   - Paste the Consumer Key and Consumer Secret
   - Click "Connect"

### eBay Setup

1. **Create an eBay Application**
   - Go to [eBay Developers](https://developer.ebay.com/)
   - Create a new application
   - Set redirect URI to: `http://localhost:3000/api/platforms/ebay/callback`
   - Request scopes: `https://api.ebay.com/oauth/api_scope/sell.inventory`, `https://api.ebay.com/oauth/api_scope/sell.fulfillment`
   - Copy App ID, Dev ID, and Cert ID to your `.env` file

2. **Connect an Account**
   - Click "Connect eBay" on the dashboard
   - Authorize the app when redirected

## Usage

### Connecting Platforms

1. Navigate to the Dashboard
2. Click on the platform you want to connect (Shopify, WooCommerce, or eBay)
3. Follow the authentication flow
4. Once connected, the platform will appear in the "Connected Platforms" section

### Syncing Inventory

1. After connecting a platform, click the "Sync" button
2. The system will:
   - Fetch all products from the platform
   - Map products by SKU
   - Create or update products in the central inventory
   - Log all operations

### Viewing Products

- Products are automatically mapped by SKU across platforms
- Each product has a central SKU and platform-specific mappings
- Master quantity is calculated from all connected platforms

### Sync Logs

- All sync operations are logged with:
  - Items processed, created, updated, and failed
  - Sync duration and status
  - Error messages (if any)

## Project Structure

```
poc-demo/
├── app/
│   ├── api/
│   │   ├── platforms/          # Platform connection APIs
│   │   │   ├── connect/
│   │   │   ├── shopify/        # Shopify OAuth
│   │   │   ├── woocommerce/    # WooCommerce connection
│   │   │   ├── ebay/           # eBay OAuth
│   │   │   ├── sync/           # Sync endpoint
│   │   │   └── list/           # List platforms
│   │   ├── webhooks/           # Webhook handlers
│   │   ├── products/           # Product APIs
│   │   └── sync-logs/          # Sync log APIs
│   ├── dashboard/              # Dashboard page
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── ConnectShopify.tsx
│   ├── ConnectWooCommerce.tsx
│   ├── ConnecteBay.tsx
│   └── PlatformList.tsx
├── lib/
│   ├── mongodb.ts              # MongoDB connection
│   ├── encryption.ts           # Credential encryption
│   └── integrations/           # Platform integrations
│       ├── shopify.ts
│       ├── woocommerce.ts
│       └── ebay.ts
├── models/
│   ├── Platform.ts             # Platform model
│   ├── Product.ts               # Product model
│   └── SyncLog.ts               # Sync log model
└── package.json
```

## Security Features

- **Encrypted Credentials**: All platform credentials are encrypted using AES-256-GCM
- **OAuth Flows**: Secure OAuth 2.0 flows for Shopify and eBay
- **Webhook Verification**: HMAC verification for Shopify webhooks
- **Environment Variables**: Sensitive data stored in environment variables

## API Rate Limits

The system handles API rate limits with:
- Exponential backoff for retries
- Batching of requests where possible
- Respect for platform-specific rate limits

## Future Enhancements

- [ ] Real-time webhook processing for all platforms
- [ ] Automatic SKU matching and product mapping UI
- [ ] Bidirectional sync (update platforms from central inventory)
- [ ] Advanced conflict resolution rules
- [ ] Multi-user support with authentication
- [ ] Inventory forecasting and analytics
- [ ] Email notifications for sync errors
- [ ] Scheduled automatic syncs

## Local Development with Webhooks

When developing locally, Shopify webhooks can't reach `localhost`. Use a tunnel to expose your local server:

**Quick Start:**
```bash
# Terminal 1: Start your server
npm run dev

# Terminal 2: Start a tunnel (choose one)
npm run tunnel:ngrok        # Ngrok (recommended)
npm run tunnel:localtunnel  # LocalTunnel (no signup)
npm run tunnel:cloudflare   # Cloudflare Tunnel
```

**Complete Guide:** See [LOCALHOST_TUNNELING_GUIDE.md](./LOCALHOST_TUNNELING_GUIDE.md) for detailed instructions.

## Troubleshooting

### MongoDB Connection Issues
- Ensure MongoDB is running
- Check `MONGODB_URI` in `.env`
- Verify network connectivity

### OAuth Failures
- Check redirect URIs match exactly
- Verify API credentials in `.env`
- Check that scopes are correctly requested

### Webhook Issues
- For local development, use a tunnel (see above)
- Verify webhook URL is publicly accessible (not localhost)
- Check `NEXTAUTH_URL` or `TUNNEL_URL` is set correctly
- See [LOCALHOST_TUNNELING_GUIDE.md](./LOCALHOST_TUNNELING_GUIDE.md) for troubleshooting

### Sync Errors
- Check platform API credentials are valid
- Verify network connectivity
- Check sync logs for specific error messages

## License

This project is a proof of concept for multi-platform inventory management.

## Support

For issues or questions, please check the sync logs in the dashboard or review the error messages in the browser console.

