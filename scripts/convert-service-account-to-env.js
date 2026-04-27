#!/usr/bin/env node
/**
 * Convert Google Service Account JSON to environment variable format
 * Usage: node convert-service-account-to-env.js <path-to-json-file>
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node convert-service-account-to-env.js <path-to-json-file>');
  console.error('Example: node convert-service-account-to-env.js ../cg-api-ai-service-account.json');
  process.exit(1);
}

const jsonFilePath = path.resolve(args[0]);

if (!fs.existsSync(jsonFilePath)) {
  console.error(`Error: File not found: ${jsonFilePath}`);
  process.exit(1);
}

try {
  const jsonContent = fs.readFileSync(jsonFilePath, 'utf-8');
  const parsed = JSON.parse(jsonContent);

  // Validate it's a service account JSON
  if (parsed.type !== 'service_account') {
    console.error('Error: This doesn\'t appear to be a service account JSON file');
    process.exit(1);
  }

  console.log('\n✅ Service account JSON validated!\n');
  console.log('Project ID:', parsed.project_id);
  console.log('Client Email:', parsed.client_email);
  console.log('\n=== Copy this line to your .env file (local) ===\n');
  console.log(`GOOGLE_SERVICE_ACCOUNT_JSON='${jsonContent}'`);
  console.log('\n=== For Railway, copy ONLY the JSON part (without quotes) ===\n');
  console.log(jsonContent);
  console.log('\n');

} catch (error) {
  console.error('Error reading or parsing JSON file:', error.message);
  process.exit(1);
}
