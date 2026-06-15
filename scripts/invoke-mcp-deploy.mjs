import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const args = JSON.parse(
  readFileSync(join(__dirname, '_deploy_args_only_for_agent.json'), 'utf8')
);

// Emit deploy args path for agent MCP invocation
console.log(JSON.stringify({
  project_id: args.project_id,
  name: args.name,
  entrypoint_path: args.entrypoint_path,
  verify_jwt: args.verify_jwt,
  file_count: args.files.length,
  file_names: args.files.map((f) => f.name),
  index_imports: args.files.find((f) => f.name === 'index.ts').content.includes('./_shared/ai/'),
  prompts_has_business_rules: args.files
    .find((f) => f.name === '_shared/ai/prompts.ts')
    .content.includes('business_rules'),
}));
