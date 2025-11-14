# Supabase Setup Guide

## Quick Setup

The error you're seeing (`Could not find the table 'public.platforms' in the schema cache`) means the database tables haven't been created yet. Follow these steps:

### Step 1: Create Supabase Project

1. Go to https://supabase.com
2. Sign up or log in
3. Click "New Project"
4. Fill in:
   - **Name**: Your project name
   - **Database Password**: Choose a strong password (save it!)
   - **Region**: Choose closest to you
5. Wait for project to be created (2-3 minutes)

### Step 2: Get Your API Keys

1. In your Supabase project dashboard
2. Go to **Settings** → **API**
3. Copy these values:
   - **Project URL** (looks like: `https://xxxxx.supabase.co`)
   - **anon/public key** (starts with `eyJ...`)
   - **service_role key** (starts with `eyJ...`) - Keep this secret!

### Step 3: Add to .env File

Create or update your `.env` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Keep your existing variables
ENCRYPTION_KEY=your-encryption-key
SHOPIFY_API_KEY=your-shopify-key
# ... etc
```

### Step 4: Create Database Tables

1. In Supabase Dashboard, go to **SQL Editor** (left sidebar)
2. Click **New Query**
3. Open the file `supabase/schema.sql` from this project
4. Copy **ALL** the contents
5. Paste into the SQL Editor
6. Click **Run** (or press Ctrl+Enter / Cmd+Enter)
7. Wait for "Success. No rows returned" message

### Step 5: Verify Setup

1. Visit: `http://localhost:3000/api/setup/verify`
2. You should see:
   ```json
   {
     "success": true,
     "checks": {
       "platforms": { "exists": true },
       "products": { "exists": true },
       "orders": { "exists": true },
       "sync_logs": { "exists": true }
     }
   }
   ```

### Step 6: Restart Your Dev Server

```bash
# Stop the server (Ctrl+C)
npm run dev
```

## Troubleshooting

### Error: "Could not find the table"

**Solution**: You haven't run the SQL schema yet. Go to Step 4 above.

### Error: "Missing Supabase environment variables"

**Solution**: Check your `.env` file has:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Error: "permission denied for table"

**Solution**: 
1. Go to Supabase Dashboard → **Settings** → **API**
2. Check **Row Level Security (RLS)** is enabled
3. Go to **Authentication** → **Policies**
4. For each table (platforms, products, orders, sync_logs), create a policy:
   - **Policy Name**: `Allow all operations`
   - **Allowed Operation**: ALL
   - **Target Roles**: `authenticated`, `anon`
   - **USING expression**: `true`
   - **WITH CHECK expression**: `true`

Or temporarily disable RLS for development:
1. Go to **Authentication** → **Policies**
2. For each table, click **Disable RLS** (not recommended for production)

### Tables Created But Still Getting Errors

1. Check the Supabase Dashboard → **Table Editor**
2. Verify you see: `platforms`, `products`, `orders`, `sync_logs`
3. If tables exist, try:
   - Refresh the schema cache: Go to **Settings** → **API** → Click "Reload schema"
   - Restart your Next.js dev server

## What Gets Created

The SQL schema creates:

- **4 Tables**:
  - `platforms` - Connected e-commerce platforms
  - `products` - Product inventory
  - `orders` - Order history
  - `sync_logs` - Sync operation logs

- **Indexes**: For fast queries
- **Foreign Keys**: Relationships between tables
- **Triggers**: Auto-update `updated_at` timestamps

## Next Steps

Once setup is complete:

1. ✅ Test platform connection: Connect a Shopify/WooCommerce store
2. ✅ Test product sync: Fetch products from a platform
3. ✅ Verify data: Check Supabase Dashboard → Table Editor

## Need Help?

- Visit `/api/setup/verify` for automated setup check
- Check Supabase logs: Dashboard → **Logs** → **Postgres Logs**
- Review error messages - they now include setup instructions


