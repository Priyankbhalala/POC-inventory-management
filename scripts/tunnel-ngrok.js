#!/usr/bin/env node

/**
 * Ngrok Tunnel Script
 * Exposes localhost to the internet for Shopify webhook testing
 * 
 * Usage: node scripts/tunnel-ngrok.js [port]
 * Default port: 3000
 */

const { spawn } = require('child_process');
const readline = require('readline');

const port = process.argv[2] || process.env.PORT || 3000;

console.log('🚀 Starting Ngrok tunnel...');
console.log(`📡 Exposing localhost:${port} to the internet`);
console.log('');

// Check if ngrok is installed
const ngrokCheck = spawn('ngrok', ['version'], { stdio: 'pipe' });

ngrokCheck.on('error', (error) => {
  console.error('❌ Error: ngrok is not installed or not in PATH');
  console.error('');
  console.error('📦 Install ngrok:');
  console.error('   npm install -g ngrok');
  console.error('   or download from: https://ngrok.com/download');
  console.error('');
  process.exit(1);
});

ngrokCheck.on('close', (code) => {
  if (code !== 0) {
    console.error('❌ ngrok is not installed');
    console.error('📦 Install: npm install -g ngrok');
    process.exit(1);
  }

  // Start ngrok
  const ngrok = spawn('ngrok', ['http', port.toString()], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let output = '';

  ngrok.stdout.on('data', (data) => {
    output += data.toString();
    const lines = output.split('\n');
    
    // Look for the forwarding URL
    for (const line of lines) {
      if (line.includes('Forwarding')) {
        const match = line.match(/https:\/\/[a-z0-9-]+\.ngrok-free\.app/);
        if (match) {
          const url = match[0];
          console.log('✅ Ngrok tunnel is active!');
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
      }
    }
  });

  ngrok.stderr.on('data', (data) => {
    const message = data.toString();
    if (!message.includes('started tunnel')) {
      process.stderr.write(data);
    }
  });

  ngrok.on('close', (code) => {
    if (code !== 0) {
      console.error(`\n❌ Ngrok exited with code ${code}`);
    } else {
      console.log('\n👋 Tunnel closed');
    }
  });

  // Handle Ctrl+C
  process.on('SIGINT', () => {
    console.log('\n\n🛑 Stopping tunnel...');
    ngrok.kill();
    process.exit(0);
  });
});


