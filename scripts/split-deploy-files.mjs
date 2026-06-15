import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const payload = JSON.parse(
  readFileSync(join(__dirname, '_mcp_deploy_ai_chat.json'), 'utf8')
);

// Split files into individual JSON files for MCP tool invocation
for (const file of payload.files) {
  const safeName = file.name.replace(/[\\/]/g, '__');
  writeFileSync(
    join(__dirname, `_deploy_file_${safeName}.json`),
    JSON.stringify({ name: file.name, content: file.content }),
    'utf8'
  );
}

writeFileSync(
  join(__dirname, '_deploy_meta.json'),
  JSON.stringify({
    project_id: payload.project_id,
    name: payload.name,
    entrypoint_path: payload.entrypoint_path,
    verify_jwt: payload.verify_jwt,
    fileNames: payload.files.map((f) => f.name),
  }),
  'utf8'
);

console.log('Split', payload.files.length, 'files');
