import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const payload = JSON.parse(
  readFileSync(join(__dirname, '_mcp_deploy_ai_daily_quote.json'), 'utf8')
);

for (const file of payload.files) {
  const safeName = file.name.replace(/[\\/]/g, '__');
  writeFileSync(
    join(__dirname, `_deploy_dq_${safeName}.json`),
    JSON.stringify({ name: file.name, content: file.content }),
    'utf8'
  );
}

console.log('Split', payload.files.length, 'files');
