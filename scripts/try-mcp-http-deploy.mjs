import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const args = JSON.parse(
  readFileSync(join(__dirname, '_deploy_args_only_for_agent.json'), 'utf8')
);

const response = await fetch('https://mcp.supabase.com/mcp', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'deploy_edge_function',
      arguments: args,
    },
  }),
});

const text = await response.text();
console.log('status', response.status);
console.log(text.slice(0, 2000));
