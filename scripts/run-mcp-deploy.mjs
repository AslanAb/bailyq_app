import fs from 'node:fs';
import path from 'node:path';

const payloadPath = process.argv[2];
if (!payloadPath) {
  console.error('Usage: node run-mcp-deploy.mjs <payload.json>');
  process.exit(1);
}

const args = JSON.parse(fs.readFileSync(path.resolve(payloadPath), 'utf8'));
// Emit payload for MCP deploy_edge_function tool consumption
process.stdout.write(JSON.stringify(args));
