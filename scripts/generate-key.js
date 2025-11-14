const crypto = require('crypto');

// Generate a 32-byte encryption key
const key = crypto.randomBytes(32).toString('hex');

console.log('\n🔐 Generated Encryption Key:');
console.log('='.repeat(50));
console.log(key);
console.log('='.repeat(50));
console.log('\nAdd this to your .env file as:');
console.log(`ENCRYPTION_KEY=${key}\n`);



