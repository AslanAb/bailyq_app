import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const args = JSON.parse(readFileSync(join(__dirname, '_deploy_args_for_mcp.json'), 'utf8'));

// Normalize CRLF to LF for deploy bundle (matches successful prior deploys)
for (const file of args.files) {
  file.content = file.content.replace(/\r\n/g, '\n');
}

process.stdout.write(JSON.stringify(args));
