import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const payload = JSON.parse(
  readFileSync(join(__dirname, '_deploy-ai-chat-payload.json'), 'utf8')
);

// Emit one JSON line for agent MCP invocation
process.stdout.write(
  JSON.stringify({
    server: 'plugin-supabase-supabase',
    toolName: 'deploy_edge_function',
    arguments: payload,
  })
);
