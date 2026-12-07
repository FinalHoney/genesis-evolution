import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import {
  assertDatabaseUrlAllowed,
  assertStampMatches,
  DatabaseRefusedError,
  GENESIS_SCHEMA,
  parseStampRows,
  type ConnectionTarget,
  type DatabaseTarget,
  type InstanceStamp,
} from './policy.ts';
import * as schema from './schema.ts';

export type GenesisDatabase = PostgresJsDatabase<typeof schema>;
type SqlClient = postgres.Sql;

export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../migrations', import.meta.url));
export const MIGRATIONS_SCHEMA = 'drizzle';
/** Session-level advisory lock key serializing initialization of one database ("genesis_e"). */
export const INITIALIZE_LOCK_KEY = 0x67656e657369735fn;

export interface DatabaseHandle {
  readonly db: GenesisDatabase;
  readonly stamp: InstanceStamp;
  close(): Promise<void>;
}

export interface OpenOptions {
  /** Pool size. Defaults to 4. */
  readonly maxConnections?: number;
}

/**
 * Driver options built only from a checked target. Every option the driver would otherwise
 * take from the URL or from PG* environment variables is set explicitly.
 */
export function driverOptions(target: ConnectionTarget, maxConnections: number) {
  return {
    host: [target.host],
    port: [target.port],
    database: target.database,
    username: target.username,
    password: target.password,
    ssl: target.ssl,
    sslnegotiation: null,
    target_session_attrs: undefined,
    max: maxConnections,
    connect_timeout: 10,
    prepare: true,
    debug: false,
    fetch_types: true,
    onnotice: () => {},
    connection: { application_name: 'genesis-evolution', search_path: GENESIS_SCHEMA },
  } as const;
}

/** Connects to a checked target. Never accepts a URL, so nothing bypasses the policy. */
export function connectTarget(target: ConnectionTarget, maxConnections = 1): SqlClient {
  return postgres(driverOptions(target, maxConnections) as unknown as postgres.Options<{}>);
}

async function assertSchema(sql: SqlClient): Promise<void> {
  const [row] = await sql<{ schema: string | null; search_path: string }[]>`
    select current_schema() as schema, current_setting('search_path') as search_path`;
  if (row?.schema !== GENESIS_SCHEMA || row.search_path !== GENESIS_SCHEMA) {
    throw new DatabaseRefusedError('SCHEMA_MISMATCH', `operations must resolve to the ${GENESIS_SCHEMA} schema`);
  }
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

/** Readable form of the stamp for harness use; checks the schema first. */
export async function readStampOf(sql: SqlClient): Promise<InstanceStamp | null> {
  await assertSchema(sql);
  return (await readStamp(sql)).stamp;
}

/**
 * Counts user-created objects anywhere in the database: schemas other than `public`, and
 * relations, routines, types, extensions (other than plpgsql) and event triggers.
 */
async function countUserObjects(sql: SqlClient): Promise<number> {
  const [row] = await sql<{ total: number }[]>`
    with user_namespaces as (
      select oid, nspname from pg_catalog.pg_namespace
      where nspname not in ('pg_catalog', 'information_schema', 'pg_toast')
        and nspname not like 'pg\_temp\_%' and nspname not like 'pg\_toast\_temp\_%'
    )
    select (
      (select count(*) from user_namespaces where nspname <> 'public')
      + (select count(*) from pg_catalog.pg_class where relnamespace in (select oid from user_namespaces))
      + (select count(*) from pg_catalog.pg_proc where pronamespace in (select oid from user_namespaces))
      + (select count(*) from pg_catalog.pg_type where typnamespace in (select oid from user_namespaces))
      + (select count(*) from pg_catalog.pg_extension where extname <> 'plpgsql')
      + (select count(*) from pg_catalog.pg_event_trigger)
    )::int as total`;
  return row?.total ?? 0;
}

/**
 * Opens a database for normal use. Refuses, before returning, unless the connection string is
 * allowed for the role, the session resolves to the Genesis schema, and the database's stamp
 * matches the role (and instance id, if given). Never migrates or stamps.
 */
export async function openDatabase(target: DatabaseTarget, options: OpenOptions = {}): Promise<DatabaseHandle> {
  const connection = assertDatabaseUrlAllowed(target.role, target.databaseUrl);
  const sql = connectTarget(connection, options.maxConnections ?? 4);
  try {
    await assertSchema(sql);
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
 * Competing initializations of the same database are serialized by a session advisory lock.
 * A database already stamped for another role or instance is refused before any migration runs,
 * and so is an unstamped database that already holds user-created objects in any schema. An
 * unstamped database whose `genesis_instance` table exists is treated as an interrupted earlier
 * initialization and completed.
 */
export async function initializeDatabase(target: DatabaseTarget): Promise<InitializeResult> {
  if (target.role === 'authoritative') {
    throw new DatabaseRefusedError(
      'AUTHORITATIVE_NOT_DESIGNATED',
      'no authoritative host has been designated (OQ-001); an authoritative database cannot be created',
    );
  }
  const connection = assertDatabaseUrlAllowed(target.role, target.databaseUrl);
  // One connection, so the session lock and every statement below share it.
  const sql = connectTarget(connection, 1);
  try {
    await assertSchema(sql);
    await sql`select pg_catalog.pg_advisory_lock(${INITIALIZE_LOCK_KEY.toString()}::bigint)`;

    const before = await readStamp(sql);
    if (before.stamp !== null) {
      assertStampMatches(before.stamp, target);
    } else if (!before.hasTable && (await countUserObjects(sql)) > 0) {
      throw new DatabaseRefusedError(
        'FOREIGN_DATABASE',
        'the database is not stamped but already contains user-created objects; refusing to migrate it',
      );
    }

    const db = drizzle(sql, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER, migrationsSchema: MIGRATIONS_SCHEMA });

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
    // Ending the session releases the advisory lock.
    await sql.end({ timeout: 5 });
  }
}
