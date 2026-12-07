// Migrates and stamps the local development database named by DATABASE_URL.
// Refuses every role except development, and any database stamped for another role.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const { initializeDatabase, loadConfig } = await import('../packages/kernel/src/index.ts');

try {
  const config = loadConfig(process.env);
  if (config.role !== 'development') {
    throw new Error(`db:init initializes development databases only; the configured role is ${config.role}`);
  }
  const result = await initializeDatabase({
    role: config.role,
    databaseUrl: config.databaseUrl,
    expectedInstanceId: config.databaseInstanceId,
  });
  console.log(
    `${result.stamped ? 'Stamped' : 'Already stamped'}: role ${result.stamp.role}, instance id ${result.stamp.instanceId}. Migrations are current.`,
  );
} catch (error) {
  console.error(`db:init refused: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
