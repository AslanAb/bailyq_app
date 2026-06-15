import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..', 'supabase', 'functions');

const files = [
  {
    name: 'index.ts',
    path: join(root, 'ai-chat', 'index.ts'),
    transform: (content) =>
      content.replaceAll("from '../_shared/ai/", "from './_shared/ai/"),
  },
  { name: '_shared/ai/config.ts', path: join(root, '_shared', 'ai', 'config.ts') },
  { name: '_shared/ai/deepseek.ts', path: join(root, '_shared', 'ai', 'deepseek.ts') },
  { name: '_shared/ai/http.ts', path: join(root, '_shared', 'ai', 'http.ts') },
  { name: '_shared/ai/prompts.ts', path: join(root, '_shared', 'ai', 'prompts.ts') },
  { name: '_shared/ai/summary.ts', path: join(root, '_shared', 'ai', 'summary.ts') },
  { name: '_shared/ai/types.ts', path: join(root, '_shared', 'ai', 'types.ts') },
  { name: '_shared/ai/snapshot-cache.ts', path: join(root, '_shared', 'ai', 'snapshot-cache.ts') },
];

const payload = {
  project_id: 'mcuvozjlvifdhihqwosh',
  name: 'ai-chat',
  entrypoint_path: 'index.ts',
  verify_jwt: true,
  files: files.map(({ name, path, transform }) => {
    let content = readFileSync(path, 'utf8');
    if (transform) {
      content = transform(content);
    }
    return { name, content };
  }),
};

const outPath = join(__dirname, '_mcp_deploy_ai_chat.json');
writeFileSync(outPath, JSON.stringify(payload));
console.log(outPath);
