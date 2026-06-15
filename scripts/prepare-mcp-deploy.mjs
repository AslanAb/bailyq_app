import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const payload = JSON.parse(
  readFileSync(join(__dirname, '_mcp_deploy_ai_chat.json'), 'utf8')
);

// Write deploy args for MCP invocation
writeFileSync(
  join(__dirname, '_deploy_mcp_args_only.json'),
  JSON.stringify({
    project_id: payload.project_id,
    name: payload.name,
    entrypoint_path: payload.entrypoint_path,
    verify_jwt: payload.verify_jwt,
    files: payload.files,
  }),
  'utf8'
);

console.log('Wrote deploy args with', payload.files.length, 'files');
