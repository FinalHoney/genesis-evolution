import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import {
  assertDatabaseUrlAllowed,
  assertStampMatches,
  DatabaseRefusedError,
  parseStampRows,
  type DatabaseTarget,
  type InstanceStamp,
} from './policy.ts';
import * as schema from './schema.ts';

export type GenesisDatabase = PostgresJsDatabase<typeof schema>;
type SqlClient = postgres.Sql;

export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../migrations', import.meta.url));

export interface DatabaseHandle {
  readonly db: GenesisDatabase;
  readonly stamp: InstanceStamp;
  close(): Promise<void>;
}

export interface OpenOptions {
  /** Pool size. Defaults to 4. */
  readonly maxConnections?: number;
}

function connect(databaseUrl: string, maxConnections: number): SqlClient {
  return postgres(databaseUrl, { max: maxConnections, onnotice: () => {}, connect_timeout: 10 });
}

async function readStamp(sql: SqlClient): Promise<{ hasTable: boolean; stamp: InstanceStamp | null }> {
  const [found] = await sql<{ present: boolean }[]>`
    select to_regclass('public.genesis_instance') is not null as present`;
  if (found?.present !== true) {
    return { hasTable: false, stamp: null };
  }
  const rows = await sql`select instance_id::text as instance_id, role from public.genesis_instance`;
  return { hasTable: true, stamp: parseStampRows(rows) };
}

/**
 * Opens a database for normal use. Refuses, before returning, unless the connection string is
 * allowed for the role and the database's stamp matches the role (and instance id, if given).
 * Never migrates or stamps.
 */
export async function openDatabase(target: DatabaseTarget, options: OpenOptions = {}): Promise<DatabaseHandle> {
  assertDatabaseUrlAllowed(target.role, target.databaseUrl);
  const sql = connect(target.databaseUrl as string, options.maxConnections ?? 4);
  try {
    const { stamp } = await readStamp(sql);
    const verified = assertStampMatches(stamp, target);
    return { db: drizzle(sql, { schema }), stamp: verified, close: () => sql.end({ timeout: 5 }) };
  } catch (error) {
    await sql.end({ timeout: 5 });
    throw error;
  }
}

export interface InitializeResult {
  readonly stamp: InstanceStamp;
  /** True when this call wrote the stamp; false when the database was already stamped. */
  readonly stamped: boolean;
}

/**
 * Brings a development or test database to the latest migration and stamps it on first use.
 * A database already stamped for another role or instance is refused before any migration runs,
 * and so is an unstamped database that already holds tables of its own.
 */
export async function initializeDatabase(target: DatabaseTarget): Promise<InitializeResult> {
  if (target.role === 'authoritative') {
    throw new DatabaseRefusedError(
      'AUTHORITATIVE_NOT_DESIGNATED',
      'no authoritative host has been designated (OQ-001); an authoritative database cannot be created',
    );
  }
  assertDatabaseUrlAllowed(target.role, target.databaseUrl);
  const sql = connect(target.databaseUrl as string, 1);
  try {
    const before = await readStamp(sql);
    if (before.stamp !== null) {
      assertStampMatches(before.stamp, target);
    } else if (!before.hasTable) {
      const [usage] = await sql<{ tables: number; drizzle: boolean }[]>`
        select
          (select count(*)::int from pg_catalog.pg_tables where schemaname = 'public') as tables,
          exists (select 1 from pg_catalog.pg_namespace where nspname = 'drizzle') as drizzle`;
      if ((usage?.tables ?? 0) > 0 || usage?.drizzle === true) {
        throw new DatabaseRefusedError(
          'FOREIGN_DATABASE',
          'the database is not stamped but already contains tables; refusing to migrate it',
        );
      }
    }

    const db = drizzle(sql, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

    let stamped = false;
    if (before.stamp === null) {
      const inserted = await sql`
        insert into public.genesis_instance (instance_id, role)
        values (${target.expectedInstanceId ?? randomUUID()}, ${target.role})
        on conflict do nothing
        returning instance_id`;
      stamped = inserted.length === 1;
    }
    const after = await readStamp(sql);
    return { stamp: assertStampMatches(after.stamp, target), stamped };
  } finally {
    await sql.end({ timeout: 5 });
  }
}
