# Quick Fix: "Could not find the table" Error

## The Problem

You're seeing this error:
```
Could not find the table 'public.platforms' in the schema cache
```

This means **the database tables haven't been created yet** in your Supabase project.

## Quick Solution (3 Steps)

### 1. Open Supabase SQL Editor
- Go to your Supabase Dashboard: https://supabase.com/dashboard
- Select your project
- Click **SQL Editor** in the left sidebar
- Click **New Query**

### 2. Run the Schema
- Open the file `supabase/schema.sql` in this project
- Copy **ALL** the contents (Ctrl+A, Ctrl+C)
- Paste into the SQL Editor
- Click **Run** (or press Ctrl+Enter)

### 3. Verify
- Visit: http://localhost:3000/api/setup/verify
- You should see `"success": true`

## That's It! ✅

Your tables are now created. Refresh your app and the errors should be gone.

## Still Having Issues?

1. **Check your .env file** has:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```

2. **Restart your dev server**:
   ```bash
   # Stop (Ctrl+C) and restart
   npm run dev
   ```

3. **Check Supabase Dashboard**:
   - Go to **Table Editor**
   - You should see: `platforms`, `products`, `orders`, `sync_logs`

For detailed setup instructions, see [SUPABASE_SETUP_GUIDE.md](./SUPABASE_SETUP_GUIDE.md)


