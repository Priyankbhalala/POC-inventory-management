# Localhost Tunneling Guide for Shopify Webhooks

When developing locally, Shopify can't reach `http://localhost:3000` because it's private to your computer. This guide shows you how to expose your local server to the internet using tunneling tools.

## 🎯 Quick Start

### Option 1: Ngrok (Recommended)

```bash
# Install ngrok (one-time)
npm install -g ngrok

# Start your Next.js server
npm run dev

# In another terminal, start the tunnel
npm run tunnel:ngrok
```

Copy the public URL shown (e.g., `https://abc123.ngrok-free.app`) and use it in Shopify.

### Option 2: LocalTunnel (No Signup Required)

```bash
# Start your Next.js server
npm run dev

# In another terminal, start the tunnel
npm run tunnel:localtunnel
```

### Option 3: Cloudflare Tunnel

```bash
# Install cloudflared (one-time)
# Windows: Download from https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/
# macOS: brew install cloudflare/cloudflare/cloudflared
# Linux: Download from https://github.com/cloudflare/cloudflared/releases

# Start your Next.js server
npm run dev

# In another terminal, start the tunnel
npm run tunnel:cloudflare
```

---

## 📋 Detailed Instructions

### Prerequisites

1. **Your Next.js server must be running** on port 3000 (or specify a different port)
2. **You need a tunnel tool** installed (see options below)

### Step-by-Step: Using Ngrok

#### 1. Install Ngrok

**Option A: Using npm (Recommended)**
```bash
npm install -g ngrok
```

**Option B: Download from Website**
- Visit https://ngrok.com/download
- Download for your OS
- Add to PATH

#### 2. Start Your Local Server

```bash
npm run dev
```

Your server should be running on `http://localhost:3000`

#### 3. Start Ngrok Tunnel

**Using npm script:**
```bash
npm run tunnel:ngrok
```

**Or manually:**
```bash
ngrok http 3000
```

#### 4. Copy Your Public URL

Ngrok will display something like:
```
Forwarding  https://3e0a-2409-4041-2e9a-1234.ngrok-free.app -> http://localhost:3000
```

#### 5. Update Environment Variable

**Option A: Update `.env` file**
```env
NEXTAUTH_URL=https://3e0a-2409-4041-2e9a-1234.ngrok-free.app
```

**Option B: Set temporarily (PowerShell)**
```powershell
$env:NEXTAUTH_URL="https://3e0a-2409-4041-2e9a-1234.ngrok-free.app"
```

**Option B: Set temporarily (Bash)**
```bash
export NEXTAUTH_URL="https://3e0a-2409-4041-2e9a-1234.ngrok-free.app"
```

#### 6. Register Webhooks in Shopify

Use this URL in Shopify:
```
https://3e0a-2409-4041-2e9a-1234.ngrok-free.app/api/webhooks/shopify
```

Or use the programmatic registration endpoint:
```bash
# Make sure NEXTAUTH_URL is set, then call:
POST /api/platforms/shopify/register-webhooks
```

---

### Step-by-Step: Using LocalTunnel

#### 1. Start Your Local Server

```bash
npm run dev
```

#### 2. Start LocalTunnel

**Using npm script:**
```bash
npm run tunnel:localtunnel
```

**Or manually:**
```bash
npx localtunnel --port 3000
```

#### 3. Copy Your Public URL

LocalTunnel will display:
```
your url is: https://mystic-bird-34.loca.lt
```

#### 4. Update Environment Variable

```env
NEXTAUTH_URL=https://mystic-bird-34.loca.lt
```

Or set temporarily:
```powershell
# PowerShell
$env:NEXTAUTH_URL="https://mystic-bird-34.loca.lt"
```

```bash
# Bash
export NEXTAUTH_URL="https://mystic-bird-34.loca.lt"
```

#### 5. Register Webhooks

Use this URL in Shopify:
```
https://mystic-bird-34.loca.lt/api/webhooks/shopify
```

---

### Step-by-Step: Using Cloudflare Tunnel

#### 1. Install Cloudflared

**Windows:**
- Download from: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/
- Extract and add to PATH

**macOS:**
```bash
brew install cloudflare/cloudflare/cloudflared
```

**Linux:**
- Download from: https://github.com/cloudflare/cloudflared/releases
- Extract and add to PATH

#### 2. Start Your Local Server

```bash
npm run dev
```

#### 3. Start Cloudflare Tunnel

**Using npm script:**
```bash
npm run tunnel:cloudflare
```

**Or manually:**
```bash
cloudflared tunnel --url http://localhost:3000
```

#### 4. Copy Your Public URL

Cloudflare will display something like:
```
https://abc123.trycloudflare.com
```

#### 5. Update Environment Variable

```env
NEXTAUTH_URL=https://abc123.trycloudflare.com
```

#### 6. Register Webhooks

Use this URL in Shopify:
```
https://abc123.trycloudflare.com/api/webhooks/shopify
```

---

## 🔧 Using Different Ports

If your server runs on a different port (e.g., 8080), specify it:

```bash
# Ngrok
npm run tunnel:ngrok 8080
# or
ngrok http 8080

# LocalTunnel
npm run tunnel:localtunnel 8080
# or
npx localtunnel --port 8080

# Cloudflare
npm run tunnel:cloudflare 8080
# or
cloudflared tunnel --url http://localhost:8080
```

---

## 🎯 Complete Workflow Example

Here's a complete example using Ngrok:

### Terminal 1: Start Your Server
```bash
npm run dev
```

### Terminal 2: Start Tunnel
```bash
npm run tunnel:ngrok
```

Output:
```
✅ Ngrok tunnel is active!

🌐 Public URL: https://3e0a-2409-4041-2e9a-1234.ngrok-free.app
🔗 Webhook URL: https://3e0a-2409-4041-2e9a-1234.ngrok-free.app/api/webhooks/shopify

📝 Update your .env file:
   NEXTAUTH_URL=https://3e0a-2409-4041-2e9a-1234.ngrok-free.app
```

### Terminal 3: Update Environment (Optional)
```powershell
# PowerShell
$env:NEXTAUTH_URL="https://3e0a-2409-4041-2e9a-1234.ngrok-free.app"
```

### Register Webhooks

**Option A: Via API**
```bash
# Make sure NEXTAUTH_URL is set, then:
curl -X POST http://localhost:3000/api/platforms/shopify/register-webhooks \
  -H "Content-Type: application/json" \
  -d '{"platformId": "your-platform-id"}'
```

**Option B: Via Shopify Admin**
1. Go to Shopify Admin → Settings → Notifications
2. Create webhook
3. URL: `https://3e0a-2409-4041-2e9a-1234.ngrok-free.app/api/webhooks/shopify`
4. Event: Select your event (e.g., "Product update")
5. Save

---

## 🔄 Using TUNNEL_URL Environment Variable

For convenience, you can use `TUNNEL_URL` instead of `NEXTAUTH_URL` when using tunnels. This allows you to keep `NEXTAUTH_URL` for production while using tunnels for development.

```env
# .env file
NEXTAUTH_URL=http://localhost:3000  # Default/fallback
TUNNEL_URL=https://abc123.ngrok-free.app  # Active tunnel URL
```

The webhook registration will prioritize `TUNNEL_URL` over `NEXTAUTH_URL`.

---

## ⚠️ Important Notes

### 1. Tunnel URLs Change
- **Ngrok free tier**: URL changes every time you restart (unless you have a paid plan)
- **LocalTunnel**: URL changes each time
- **Cloudflare**: URL changes each time

**Solution**: Update `NEXTAUTH_URL` or `TUNNEL_URL` and re-register webhooks when the URL changes.

### 2. Keep Tunnel Running
- The tunnel must stay running while testing webhooks
- If you close the tunnel, Shopify can't reach your server
- Keep the tunnel terminal open

### 3. Ngrok Free Tier Limitations
- Ngrok free tier shows an interstitial page on first visit
- This can cause webhook delivery issues
- Consider using LocalTunnel or Cloudflare for testing

### 4. Security
- Tunnels expose your local server to the internet
- Only use during development
- Never use tunnels in production
- Your webhook endpoint should still verify HMAC signatures

---

## 🐛 Troubleshooting

### Problem: Tunnel shows "Connection refused"

**Solution:**
- Make sure your Next.js server is running first
- Check the port matches (default is 3000)
- Verify the server is accessible at `http://localhost:3000`

### Problem: Webhooks not received

**Solutions:**
1. Verify tunnel is running and URL is correct
2. Check `NEXTAUTH_URL` or `TUNNEL_URL` is set correctly
3. Re-register webhooks with the new tunnel URL
4. Check Shopify webhook delivery logs
5. Verify webhook endpoint is accessible: `https://your-tunnel-url/api/webhooks/shopify`

### Problem: Ngrok shows interstitial page

**Solution:**
- This is normal for free tier
- Click "Visit Site" to proceed
- Consider using LocalTunnel or Cloudflare instead
- Or upgrade to Ngrok paid plan for custom domains

### Problem: "ngrok not found" or "cloudflared not found"

**Solution:**
- Install the tool globally or ensure it's in PATH
- For LocalTunnel, it uses `npx` so no installation needed

### Problem: Port already in use

**Solution:**
- Use a different port: `npm run tunnel:ngrok 8080`
- Or stop the process using port 3000

---

## 📊 Comparison of Tunnel Tools

| Feature | Ngrok | LocalTunnel | Cloudflare |
|---------|-------|-------------|------------|
| **Signup Required** | Yes (free account) | No | No |
| **Installation** | npm or download | npx (no install) | Download binary |
| **Stability** | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ |
| **Custom Domain** | Paid plans | No | Yes (with setup) |
| **Speed** | Fast | Medium | Fast |
| **Interstitial Page** | Yes (free) | No | No |
| **Best For** | Production-like testing | Quick testing | Long-running tunnels |

---

## 🚀 Production Setup

**Never use tunnels in production!**

For production:
1. Deploy your app to a hosting service (Vercel, AWS, etc.)
2. Use your production domain
3. Set `NEXTAUTH_URL` to your production URL
4. Register webhooks with production URL

Example:
```env
NEXTAUTH_URL=https://yourdomain.com
```

Webhook URL:
```
https://yourdomain.com/api/webhooks/shopify
```

---

## 📚 Additional Resources

- [Ngrok Documentation](https://ngrok.com/docs)
- [LocalTunnel GitHub](https://github.com/localtunnel/localtunnel)
- [Cloudflare Tunnel Documentation](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/)
- [Shopify Webhook Documentation](https://shopify.dev/docs/apps/webhooks)

---

## ✅ Quick Checklist

- [ ] Local server running (`npm run dev`)
- [ ] Tunnel tool installed
- [ ] Tunnel started and showing public URL
- [ ] `NEXTAUTH_URL` or `TUNNEL_URL` set to tunnel URL
- [ ] Webhooks registered in Shopify with tunnel URL
- [ ] Test webhook by making a change in Shopify
- [ ] Check server logs for webhook requests

---

**Need Help?** Check the troubleshooting section or review the main [SHOPIFY_WEBHOOK_SETUP_GUIDE.md](./SHOPIFY_WEBHOOK_SETUP_GUIDE.md)

