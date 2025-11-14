# MongoDB to Supabase Migration Guide

This document outlines the migration from MongoDB to Supabase that has been completed.

## What Has Been Migrated

### ✅ Completed

1. **Database Client Setup**
   - Created `lib/supabase.ts` - Supabase client configuration
   - Removed `lib/mongodb.ts` dependency

2. **Database Schema**
   - Created `supabase/schema.sql` - Complete SQL schema for all tables
   - Tables: platforms, products, orders, sync_logs
   - Includes indexes, foreign keys, and triggers

3. **Type Definitions**
   - Created `types/database.ts` - TypeScript types for all database entities
   - Separate types for database rows (snake_case) and API responses (camelCase)

4. **Database Helper Functions**
   - `lib/db/platforms.ts` - Platform CRUD operations
   - `lib/db/products.ts` - Product CRUD operations
   - `lib/db/orders.ts` - Order CRUD operations
   - `lib/db/sync-logs.ts` - Sync log CRUD operations

5. **API Routes Updated**
   - ✅ `app/api/platforms/connect/route.ts`
   - ✅ `app/api/platforms/list/route.ts`
   - ✅ `app/api/platforms/shopify/callback/route.ts`
   - ✅ `app/api/platforms/woocommerce/connect/route.ts`
   - ✅ `app/api/products/list/route.ts`
   - ✅ `app/api/orders/import/route.ts`
   - ✅ `app/api/sync-logs/list/route.ts`

### ⚠️ Still Needs Migration

The following routes still need to be updated:

1. **`app/api/platforms/sync/route.ts`** - Complex sync logic, needs careful refactoring
2. **`app/api/platforms/shopify/fetch-products/route.ts`** - Product fetching and matching
3. **`app/api/products/unmapped/route.ts`** - Unmapped products queries
4. **`app/api/webhooks/shopify/route.ts`** - Webhook handling
5. **`app/api/platforms/shopify/register-webhooks/route.ts`** - Webhook registration
6. **`app/api/platforms/debug/route.ts`** - Debug endpoints
7. **`app/api/products/debug/route.ts`** - Debug endpoints
8. **`app/api/platforms/test-connection/route.ts`** - Connection testing
9. **`app/api/platforms/ebay/callback/route.ts`** - eBay OAuth callback

## Key Changes

### ObjectId → UUID
- MongoDB ObjectIds are replaced with UUIDs in Supabase
- All `_id` fields are now `id` (UUID strings)

### Field Naming
- Database uses snake_case: `user_id`, `platform_type`, etc.
- API responses use camelCase: `userId`, `platformType`, etc.
- Helper functions handle the conversion

### Nested Arrays
- `platformMappings` in products stored as JSONB
- `lineItems` in orders stored as JSONB
- `shippingAddress` in orders stored as JSONB

### Credentials Encryption
- Still uses the same encryption library (`lib/encryption.ts`)
- Encrypted credentials stored in `credentials_encrypted` field

## Environment Variables

Update your `.env` file:

```env
# Remove MongoDB
# MONGODB_URI=mongodb://...

# Add Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key  # Optional, for admin operations
```

## Setup Steps

1. **Create Supabase Project**
   - Go to https://supabase.com
   - Create a new project
   - Get your project URL and API keys

2. **Run SQL Schema**
   - Copy contents of `supabase/schema.sql`
   - Go to Supabase Dashboard → SQL Editor
   - Paste and run the SQL

3. **Update Environment Variables**
   - Add Supabase credentials to `.env`
   - Remove `MONGODB_URI`

4. **Install Dependencies**
   ```bash
   npm install
   ```

5. **Test Migration**
   - Start the app: `npm run dev`
   - Test platform connection
   - Test product sync
   - Verify data in Supabase dashboard

## Migration Notes

- All existing MongoDB models (`models/*.ts`) are now obsolete but kept for reference
- The `lib/mongodb.ts` file is no longer used
- Platform IDs will change from ObjectId to UUID format
- Existing data needs to be migrated separately (not included in this code migration)

## Next Steps

1. Complete migration of remaining API routes
2. Update any frontend code that references `_id` to use `id`
3. Test all functionality thoroughly
4. Migrate existing data from MongoDB to Supabase (if needed)


