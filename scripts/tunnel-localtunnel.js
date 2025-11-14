#!/usr/bin/env node

/**
 * LocalTunnel Script
 * Exposes localhost to the internet for Shopify webhook testing
 * No signup required!
 * 
 * Usage: 
 *   node scripts/tunnel-localtunnel.js [port] [subdomain]
 *   node scripts/tunnel-localtunnel.js 3000 myapp
 * 
 * Default port: 3000
 * Default subdomain: random (different each time)
 * 
 * To get the same URL every time, specify a subdomain:
 *   node scripts/tunnel-localtunnel.js 3000 myapp
 *   This will give you: https://myapp.loca.lt
 */

const { spawn } = require('child_process');

const port = process.argv[2] || process.env.PORT || 3000;
const subdomain = process.argv[3] || process.env.LOCALTUNNEL_SUBDOMAIN;

console.log('🚀 Starting LocalTunnel...');
console.log(`📡 Exposing localhost:${port} to the internet`);
if (subdomain) {
  console.log(`📌 Using subdomain: ${subdomain}`);
  console.log(`🔗 Your URL will be: https://${subdomain}.loca.lt`);
} else {
  console.log('⚠️  No subdomain specified - you\'ll get a random URL each time');
  console.log('💡 Tip: Specify a subdomain to get the same URL:');
  console.log('   node scripts/tunnel-localtunnel.js 3000 myapp');
}
console.log('');

// Build localtunnel command arguments
const ltArgs = ['--yes', 'localtunnel', '--port', port.toString()];
if (subdomain) {
  ltArgs.push('--subdomain', subdomain);
}

// Use npx to run localtunnel (no need to install globally)
const tunnel = spawn('npx', ltArgs, {
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: true
});

let output = '';

tunnel.stdout.on('data', (data) => {
  output += data.toString();
  process.stdout.write(data);
  
  // Look for the URL
  const urlMatch = output.match(/https:\/\/[a-z0-9-]+\.loca\.lt/);
  if (urlMatch && !output.includes('Webhook URL:')) {
    const url = urlMatch[0];
    console.log('');
    console.log('✅ LocalTunnel is active!');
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
  // Filter out npm warnings
  if (!message.includes('npm WARN') && !message.includes('npm notice')) {
    process.stderr.write(data);
  }
});

tunnel.on('close', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`\n❌ LocalTunnel exited with code ${code}`);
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


