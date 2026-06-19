const fs = require('fs');
const path = require('path');

const payloadPath = process.argv[2];
if (!payloadPath) {
  console.error('Usage: node mcp-deploy-runner.cjs <payload.json>');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(path.resolve(payloadPath), 'utf8'));
const args = {
  project_id: raw.project_id,
  name: raw.name,
  entrypoint_path: raw.entrypoint_path,
  verify_jwt: raw.verify_jwt,
  files: raw.files,
};

process.stdout.write(JSON.stringify(args));
