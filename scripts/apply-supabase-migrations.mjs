import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');

function loadDatabaseUrl() {
  const direct = process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL;

  if (direct) {
    return direct;
  }

  const password = process.env.SUPABASE_DB_PASSWORD;

  if (password) {
    return `postgresql://postgres:${encodeURIComponent(password)}@db.mcuvozjlvifdhihqwosh.supabase.co:5432/postgres`;
  }

  throw new Error(
    'Set DATABASE_URL or SUPABASE_DB_PASSWORD in .env to apply migrations remotely.'
  );
}

function listMigrationFiles() {
  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();
}

async function ensureMigrationsTable(client) {
  await client.query(`
    create schema if not exists supabase_migrations;

    create table if not exists supabase_migrations.schema_migrations (
      version text primary key,
      statements text[],
      name text
    );
  `);
}

async function getAppliedVersions(client) {
  const result = await client.query(
    'select version from supabase_migrations.schema_migrations order by version'
  );

  return new Set(result.rows.map((row) => row.version));
}

async function applyMigration(client, fileName) {
  const version = fileName.replace(/\.sql$/, '');
  const sql = readFileSync(path.join(migrationsDir, fileName), 'utf8');

  await client.query('begin');

  try {
    await client.query(sql);
    await client.query(
      `insert into supabase_migrations.schema_migrations (version, statements, name)
       values ($1, $2, $3)
       on conflict (version) do nothing`,
      [version, [sql], version]
    );
    await client.query('commit');
    console.log(`Applied ${fileName}`);
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

async function main() {
  const pendingOnly = process.argv.includes('--pending-only');
  const targetFiles = pendingOnly
    ? ['20260611120000_add_reserve_and_savings_goals.sql', '20260611130000_replace_reserve_with_piggy_bank.sql']
    : listMigrationFiles();

  const client = new pg.Client({
    connectionString: loadDatabaseUrl(),
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  await ensureMigrationsTable(client);

  const applied = await getAppliedVersions(client);

  for (const fileName of targetFiles) {
    const version = fileName.replace(/\.sql$/, '');

    if (applied.has(version)) {
      console.log(`Skip ${fileName} (already applied)`);
      continue;
    }

    await applyMigration(client, fileName);
  }

  await client.end();
  console.log('Done.');
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
