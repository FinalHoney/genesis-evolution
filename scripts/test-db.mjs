// Runs the database integration tests and fails, rather than skips, if no test server is configured.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

if (!process.env.GENESIS_EVOLUTION_TEST_DATABASE_URL) {
  console.error('test:db needs GENESIS_EVOLUTION_TEST_DATABASE_URL (see .env.example).');
  process.exit(1);
}

const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
const result = spawnSync(process.execPath, [vitest, 'run', 'packages/kernel/src/db'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, GENESIS_EVOLUTION_REQUIRE_DB_TESTS: '1' },
});
process.exit(result.status ?? 1);
