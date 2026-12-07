import { randomBytes } from 'node:crypto';
import postgres from 'postgres';
import { initializeDatabase, openDatabase, type DatabaseHandle, type OpenOptions } from './database.ts';
import { assertDatabaseUrlAllowed, DatabaseRefusedError, parseStampRows, type InstanceStamp } from './policy.ts';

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

export interface TestDatabase {
  readonly name: string;
  readonly url: string;
  readonly stamp: InstanceStamp;
  open(options?: OpenOptions): Promise<DatabaseHandle>;
  /** Drops the database. Refuses unless it is a harness-named database stamped `test`. */
  drop(): Promise<void>;
}

/**
 * Creates a new, uniquely named database on the test server, migrates it and stamps it `test`.
 * Each call is independent of every other database on the server.
 */
export async function createTestDatabase(serverUrl: string): Promise<TestDatabase> {
  assertDatabaseUrlAllowed('test', serverUrl);
  const name = `${TEST_DATABASE_PREFIX}${randomBytes(8).toString('hex')}`;
  const url = withDatabase(serverUrl, name);
  await createEmptyDatabase(serverUrl, name);
  try {
    const { stamp } = await initializeDatabase({ role: 'test', databaseUrl: url });
    return {
      name,
      url,
      stamp,
      open: (options) => openDatabase({ role: 'test', databaseUrl: url, expectedInstanceId: stamp.instanceId }, options),
      drop: () => dropTestDatabase(serverUrl, name),
    };
  } catch (error) {
    await dropTestDatabase(serverUrl, name, { allowUnstamped: true });
    throw error;
  }
}

/** Creates a database with nothing in it. Only for harness use and tests of the harness. */
export async function createEmptyDatabase(serverUrl: string, name: string): Promise<string> {
  assertDatabaseUrlAllowed('test', serverUrl);
  if (!TEST_DATABASE_NAME.test(name)) {
    throw new DatabaseRefusedError('NOT_A_TEST_DATABASE', 'test databases must use the harness naming pattern');
  }
  const admin = postgres(serverUrl, { max: 1, onnotice: () => {} });
  try {
    await admin.unsafe(`create database "${name}"`);
  } finally {
    await admin.end({ timeout: 5 });
  }
  return withDatabase(serverUrl, name);
}

export async function dropTestDatabase(
  serverUrl: string,
  name: string,
  options: { allowUnstamped?: boolean } = {},
): Promise<void> {
  assertDatabaseUrlAllowed('test', serverUrl);
  if (!TEST_DATABASE_NAME.test(name)) {
    throw new DatabaseRefusedError('NOT_A_TEST_DATABASE', 'only harness-named test databases can be dropped');
  }
  const target = postgres(withDatabase(serverUrl, name), { max: 1, onnotice: () => {} });
  let stamp: InstanceStamp | null;
  try {
    const [found] = await target<{ present: boolean }[]>`
      select to_regclass('public.genesis_instance') is not null as present`;
    stamp = found?.present === true
      ? parseStampRows(await target`select instance_id::text as instance_id, role from public.genesis_instance`)
      : null;
  } finally {
    await target.end({ timeout: 5 });
  }
  if (stamp === null ? options.allowUnstamped !== true : stamp.role !== 'test') {
    throw new DatabaseRefusedError('NOT_A_TEST_DATABASE', 'refusing to drop a database that is not stamped test');
  }
  const admin = postgres(serverUrl, { max: 1, onnotice: () => {} });
  try {
    await admin.unsafe(`drop database if exists "${name}" with (force)`);
  } finally {
    await admin.end({ timeout: 5 });
  }
}
