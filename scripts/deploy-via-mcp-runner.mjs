import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const args = JSON.parse(
  readFileSync(join(__dirname, '_deploy_args_only_for_agent.json'), 'utf8')
);

// Write args for MCP tool invocation (agent reads and calls deploy_edge_function)
process.stdout.write(JSON.stringify(args));
