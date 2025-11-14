#!/usr/bin/env node

/**
 * Cloudflare Tunnel Script
 * Exposes localhost to the internet for Shopify webhook testing
 * Great for stable custom domains and long-running tunnels
 * 
 * Usage: node scripts/tunnel-cloudflare.js [port]
 * Default port: 3000
 */

const { spawn } = require('child_process');

const port = process.argv[2] || process.env.PORT || 3000;

console.log('🚀 Starting Cloudflare Tunnel...');
console.log(`📡 Exposing localhost:${port} to the internet`);
console.log('');

// Check if cloudflared is installed
const cloudflaredCheck = spawn('cloudflared', ['--version'], { stdio: 'pipe' });

cloudflaredCheck.on('error', (error) => {
  console.error('❌ Error: cloudflared is not installed or not in PATH');
  console.error('');
  console.error('📦 Install cloudflared:');
  console.error('   Windows: Download from https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/');
  console.error('   macOS: brew install cloudflare/cloudflare/cloudflared');
  console.error('   Linux: Download from https://github.com/cloudflare/cloudflared/releases');
  console.error('');
  process.exit(1);
});

cloudflaredCheck.on('close', (code) => {
  if (code !== 0) {
    console.error('❌ cloudflared is not installed');
    console.error('📦 See installation instructions above');
    process.exit(1);
  }

  // Start cloudflared tunnel
  const tunnel = spawn('cloudflared', ['tunnel', '--url', `http://localhost:${port}`], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let output = '';

  tunnel.stdout.on('data', (data) => {
    output += data.toString();
    process.stdout.write(data);
    
    // Look for the URL
    const urlMatch = output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (urlMatch && !output.includes('Webhook URL:')) {
      const url = urlMatch[0];
      console.log('');
      console.log('✅ Cloudflare Tunnel is active!');
      console.log('');
      console.log('🌐 Public URL:', url);
      console.log('🔗 Webhook URL:', `${url}/api/webhooks/shopify`);
      console.log('');
      console.log('📝 Update your .env file:');
      console.log(`   NEXTAUTH_URL=${url}`);
      console.log('');
      console.log('💡 Or set it temporarily:');
      console.log(`   $env:NEXTAUTH_URL="${url}"  # PowerShell`);
      console.log(`   export NEXTAUTH_URL="${url}"  # Bash`);
      console.log('');
      console.log('⚠️  Press Ctrl+C to stop the tunnel');
      console.log('');
    }
  });

  tunnel.stderr.on('data', (data) => {
    const message = data.toString();
    // Cloudflare outputs info to stderr
    if (message.includes('https://') || message.includes('tunnel')) {
      process.stdout.write(data);
    } else {
      process.stderr.write(data);
    }
  });

  tunnel.on('close', (code) => {
    if (code !== 0) {
      console.error(`\n❌ Cloudflare Tunnel exited with code ${code}`);
    } else {
      console.log('\n👋 Tunnel closed');
    }
  });

  // Handle Ctrl+C
  process.on('SIGINT', () => {
    console.log('\n\n🛑 Stopping tunnel...');
    tunnel.kill();
    process.exit(0);
  });
});


