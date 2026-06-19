import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const payloadPath = process.argv[2];

if (!payloadPath) {
  console.error('Usage: node invoke-mcp-deploy.mjs <payload.json>');
  process.exit(1);
}

const args = JSON.parse(fs.readFileSync(path.resolve(payloadPath), 'utf8'));
// Output compact JSON for MCP deploy_edge_function tool
process.stdout.write(JSON.stringify(args));
