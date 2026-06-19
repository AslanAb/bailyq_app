import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const payloadPath = process.argv[2];

if (!payloadPath) {
  console.error('Usage: node call-mcp-deploy.mjs <payload.json>');
  process.exit(1);
}

const args = JSON.parse(fs.readFileSync(path.resolve(payloadPath), 'utf8'));
process.stdout.write(JSON.stringify(args));
