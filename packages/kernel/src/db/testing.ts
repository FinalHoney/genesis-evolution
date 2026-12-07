import { randomBytes } from 'node:crypto';
import { connectTarget, initializeDatabase, openDatabase, readStampOf, type DatabaseHandle, type OpenOptions } from './database.ts';
import { assertDatabaseUrlAllowed, DatabaseRefusedError, type ConnectionTarget, type InstanceStamp } from './policy.ts';

/** Points at a loopback PostgreSQL server, never at a specific database. Tests create their own. */
export const TEST_SERVER_URL_VARIABLE = 'GENESIS_EVOLUTION_TEST_DATABASE_URL';
/** When `1`, database tests fail instead of skipping if no test server is configured. */
export const REQUIRE_DATABASE_TESTS_VARIABLE = 'GENESIS_EVOLUTION_REQUIRE_DB_TESTS';
export const TEST_DATABASE_PREFIX = 'genesis_evolution_test_';
const TEST_DATABASE_NAME = /^genesis_evolution_test_[0-9a-f]{16}$/;

/** Returns the configured test server, or null. Throws if tests were required but none is configured. */
export function testServerUrl(env: Readonly<Record<string, string | undefined>> = process.env): string | null {
  const url = env[TEST_SERVER_URL_VARIABLE];
  if (url !== undefined && url !== '') {
    assertDatabaseUrlAllowed('test', url);
    return url;
  }
  if (env[REQUIRE_DATABASE_TESTS_VARIABLE] === '1') {
    throw new Error(`${TEST_SERVER_URL_VARIABLE} must be set when ${REQUIRE_DATABASE_TESTS_VARIABLE}=1`);
  }
  return null;
}

function withDatabase(serverUrl: string, database: string): string {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

function assertTestName(name: string, action: string): void {
  if (!TEST_DATABASE_NAME.test(name)) {
    throw new DatabaseRefusedError('NOT_A_TEST_DATABASE', `only harness-named test databases can be ${action}`);
  }
}

async function onServer<T>(server: ConnectionTarget, use: (sql: ReturnType<typeof connectTarget>) => Promise<T>): Promise<T> {
  const sql = connectTarget(server, 1);
  try {
    return await use(sql);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export interface TestDatabase {
  readonly name: string;
  readonly url: string;
  readonly stamp: InstanceStamp;
  open(options?: OpenOptions): Promise<DatabaseHandle>;
  /** Drops the database. Refuses unless it is still the harness database stamped `test` with this instance id. */
  drop(): Promise<void>;
}

/**
 * Creates a new, uniquely named database on the test server, migrates it and stamps it `test`.
 * Each call is independent of every other database on the server.
 */
export async function createTestDatabase(serverUrl: string): Promise<TestDatabase> {
  const server = assertDatabaseUrlAllowed('test', serverUrl);
  const name = `${TEST_DATABASE_PREFIX}${randomBytes(8).toString('hex')}`;
  const url = withDatabase(serverUrl, name);
  await createEmptyDatabase(serverUrl, name);
  let stamp: InstanceStamp;
  try {
    ({ stamp } = await initializeDatabase({ role: 'test', databaseUrl: url }));
  } catch (error) {
    // Only this call created the database, under a fresh random name.
    await onServer(server, (sql) => sql.unsafe(`drop database if exists "${name}" with (force)`));
    throw error;
  }
  return {
    name,
    url,
    stamp,
    open: (options) => openDatabase({ role: 'test', databaseUrl: url, expectedInstanceId: stamp.instanceId }, options),
    drop: () => dropTestDatabase(serverUrl, name, stamp.instanceId),
  };
}

/** Creates a database with nothing in it. Only for harness use and tests of the harness. */
export async function createEmptyDatabase(serverUrl: string, name: string): Promise<string> {
  const server = assertDatabaseUrlAllowed('test', serverUrl);
  assertTestName(name, 'created');
  await onServer(server, (sql) => sql.unsafe(`create database "${name}"`));
  return withDatabase(serverUrl, name);
}

/**
 * Drops a harness database. Refuses unless the name matches the harness pattern, the database
 * is stamped `test`, and, when given, its instance id equals `expectedInstanceId`.
 */
export async function dropTestDatabase(serverUrl: string, name: string, expectedInstanceId?: string): Promise<void> {
  const server = assertDatabaseUrlAllowed('test', serverUrl);
  assertTestName(name, 'dropped');
  if (name === server.database) {
    throw new DatabaseRefusedError('NOT_A_TEST_DATABASE', 'refusing to drop the server maintenance database');
  }
  const stamp = await onServer({ ...server, database: name }, readStampOf);
  if (stamp === null || stamp.role !== 'test') {
    throw new DatabaseRefusedError('NOT_A_TEST_DATABASE', 'refusing to drop a database that is not stamped test');
  }
  if (expectedInstanceId !== undefined && stamp.instanceId.toLowerCase() !== expectedInstanceId.toLowerCase()) {
    throw new DatabaseRefusedError('INSTANCE_MISMATCH', 'refusing to drop a test database with another instance id');
  }
  await onServer(server, (sql) => sql.unsafe(`drop database if exists "${name}" with (force)`));
}
