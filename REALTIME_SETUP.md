# Real-Time Updates Setup Guide

This guide explains how to enable real-time updates in your dashboard so that database changes are reflected immediately without page refresh.

## How It Works

The dashboard now uses **Supabase Realtime** to listen for database changes. When data changes in your Supabase database (products, platforms, etc.), the dashboard automatically updates without requiring a page refresh.

## Enable Realtime in Supabase

For real-time updates to work, you need to enable Realtime for your tables in Supabase:

### Step 1: Open Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to **Database** → **Replication** (or **Realtime** in newer versions)

### Step 2: Enable Realtime for Tables

Enable Realtime for the following tables:

1. **platforms** - For real-time platform connection updates
2. **products** - For real-time product inventory updates
3. **orders** (optional) - For real-time order updates
4. **sync_logs** (optional) - For real-time sync status updates

### Step 3: Verify Realtime is Enabled

You can verify Realtime is working by:

1. Opening your dashboard in the browser
2. Opening the browser console (F12)
3. You should see: `🔔 Setting up real-time subscriptions for platforms...`
4. You should see: `📡 Platforms subscription status: SUBSCRIBED`

## Testing Real-Time Updates

1. **Test Platform Updates:**
   - Open your dashboard
   - In another tab/window, update a platform in Supabase (or connect a new platform)
   - The dashboard should automatically refresh and show the changes

2. **Test Product Updates:**
   - Open your dashboard
   - In another tab/window, update a product in Supabase (or sync products)
   - The products list should automatically refresh and show the changes

## Troubleshooting

### Real-time updates not working?

1. **Check Supabase Realtime is enabled:**
   - Go to Supabase Dashboard → Database → Replication
   - Make sure the tables have Realtime enabled (toggle should be ON)

2. **Check browser console:**
   - Open browser console (F12)
   - Look for error messages
   - Check if subscriptions are connecting: `📡 Platforms subscription status: SUBSCRIBED`

3. **Check environment variables:**
   - Ensure `NEXT_PUBLIC_SUPABASE_URL` is set
   - Ensure `NEXT_PUBLIC_SUPABASE_ANON_KEY` is set

4. **Check Supabase project settings:**
   - Go to Settings → API
   - Ensure Realtime is enabled for your project

## How It's Implemented

The real-time updates use:

- **Supabase Realtime Subscriptions** - Listen to PostgreSQL changes
- **Client-side Supabase Client** - Created in `lib/supabase-client.ts`
- **React useEffect hooks** - Set up subscriptions in dashboard components
- **Automatic cleanup** - Subscriptions are cleaned up when components unmount

## Tables Monitored

- **platforms** - Monitors platform connections, sync status, and updates
- **products** - Monitors product inventory, prices, and mappings

When changes are detected, the dashboard automatically:
- Refreshes the affected data
- Updates the UI without page refresh
- Shows notifications for important changes (new connections, etc.)


