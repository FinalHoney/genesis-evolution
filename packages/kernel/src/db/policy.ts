import { z } from 'zod';
import type { EnvironmentRole } from '../config.ts';
import { STAMP_ROLES } from './schema.ts';

export type DatabaseRefusal =
  | 'NO_DATABASE_URL'
  | 'INVALID_DATABASE_URL'
  | 'HOST_NOT_ALLOWED'
  | 'UNSUPPORTED_CONNECTION_OPTION'
  | 'AUTHORITATIVE_NOT_DESIGNATED'
  | 'INSTANCE_ID_REQUIRED'
  | 'UNSTAMPED'
  | 'INVALID_STAMP'
  | 'ROLE_MISMATCH'
  | 'INSTANCE_MISMATCH'
  | 'SCHEMA_MISMATCH'
  | 'FOREIGN_DATABASE'
  | 'NOT_A_TEST_DATABASE';

/** A refusal to use a database. Messages never contain the connection string. */
export class DatabaseRefusedError extends Error {
  readonly reason: DatabaseRefusal;
  constructor(reason: DatabaseRefusal, message: string) {
    super(`${reason}: ${message}`);
    this.name = 'DatabaseRefusedError';
    this.reason = reason;
  }
}

export interface InstanceStamp {
  readonly instanceId: string;
  readonly role: EnvironmentRole;
}

export interface DatabaseTarget {
  readonly role: EnvironmentRole;
  readonly databaseUrl: string | null;
  /** When set, the database's stamped instance id must equal it. Required for `authoritative`. */
  readonly expectedInstanceId?: string | null;
}

export type SslMode = false | 'prefer' | 'require' | 'verify-full';

/**
 * The single interpretation of a connection string. The driver receives these fields and never
 * the URL itself, so the policy and the driver cannot disagree about host or database.
 */
export interface ConnectionTarget {
  /** Unbracketed: `::1`, not `[::1]`. */
  readonly host: string;
  readonly port: number;
  /** Percent-decoded. */
  readonly database: string;
  readonly username: string;
  readonly password: string;
  readonly ssl: SslMode;
}

/** Every Genesis Evolution table lives here; connections pin `search_path` to it. */
export const GENESIS_SCHEMA = 'public';

const SSL_MODES: Readonly<Record<string, SslMode>> = {
  disable: false,
  prefer: 'prefer',
  require: 'require',
  'verify-full': 'verify-full',
};
// libpq-style parameters that can redirect a connection away from the URL's host.
const REDIRECTING_PARAMS = new Set(['host', 'hostaddr', 'service', 'servicefile', 'target_session_attrs']);
const IPV4_LOOPBACK = /^127\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
// Control characters: NUL in particular would be truncated by the server.
const CONTROL = /[\u0000-\u001f\u007f]/;

function invalid(message: string): DatabaseRefusedError {
  return new DatabaseRefusedError('INVALID_DATABASE_URL', message);
}

function decode(component: string, what: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(component);
  } catch {
    throw invalid(`the ${what} in the database connection string has malformed percent-encoding`);
  }
  if (CONTROL.test(decoded)) {
    throw invalid(`the ${what} in the database connection string contains control characters`);
  }
  return decoded;
}

function isLoopback(host: string): boolean {
  if (host === 'localhost' || host === '::1') {
    return true;
  }
  const octets = IPV4_LOOPBACK.exec(host);
  return octets !== null && octets.slice(1).every((octet) => Number(octet) <= 255);
}

/**
 * Parses and checks a connection string before anything connects. `development` and `test` may
 * only reach a database on this machine's loopback interface, so they can never touch an
 * authoritative database on another host. Only `sslmode` is accepted as a query parameter;
 * anything else, including `search_path` and `options`, is refused.
 */
export function assertDatabaseUrlAllowed(role: EnvironmentRole, databaseUrl: string | null): ConnectionTarget {
  if (databaseUrl === null || databaseUrl === '') {
    throw new DatabaseRefusedError('NO_DATABASE_URL', 'no database connection string is configured; there is no default');
  }
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw invalid('the database connection string is not a valid URL');
  }
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw invalid('the database connection string must use postgres:// or postgresql://');
  }
  if (url.hash !== '') {
    throw invalid('the database connection string must not contain a fragment');
  }

  const rawHost = url.hostname.toLowerCase();
  if (rawHost === '') {
    throw invalid('the database connection string must name a host');
  }
  if (rawHost.includes(',') || rawHost.includes('%') || rawHost.includes('/')) {
    throw new DatabaseRefusedError('HOST_NOT_ALLOWED', 'multiple hosts, encoded hosts and socket paths are not accepted');
  }
  const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
  const port = url.port === '' ? 5432 : Number(url.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw invalid('the database connection string has an invalid port');
  }

  const database = decode(url.pathname.replace(/^\//, ''), 'database name');
  if (database === '' || database.includes('/')) {
    throw invalid('the database connection string must name exactly one database');
  }
  const username = decode(url.username, 'user name');
  if (username === '') {
    throw invalid('the database connection string must name a user');
  }
  const password = decode(url.password, 'password');

  let ssl: SslMode = false;
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    if (REDIRECTING_PARAMS.has(key)) {
      throw new DatabaseRefusedError('HOST_NOT_ALLOWED', `connection parameter ${key} is not accepted`);
    }
    const mode = key === 'sslmode' && values.length === 1 ? SSL_MODES[values[0] as string] : undefined;
    if (mode === undefined) {
      throw new DatabaseRefusedError(
        'UNSUPPORTED_CONNECTION_OPTION',
        `connection parameter ${key} is not supported; only one sslmode of ${Object.keys(SSL_MODES).join(', ')} is`,
      );
    }
    ssl = mode;
  }

  if (role !== 'authoritative' && !isLoopback(host)) {
    throw new DatabaseRefusedError('HOST_NOT_ALLOWED', `the ${role} role may only connect to a loopback address`);
  }
  return { host, port, database, username, password, ssl };
}

const StampRowSchema = z.object({
  instance_id: z.uuid(),
  role: z.enum(STAMP_ROLES),
});

/** Validates stamp rows read from a database. Anything unexpected is refused, never coerced. */
export function parseStampRows(rows: readonly unknown[]): InstanceStamp | null {
  if (rows.length === 0) {
    return null;
  }
  const parsed = rows.length === 1 ? StampRowSchema.safeParse(rows[0]) : null;
  if (parsed === null || !parsed.success) {
    throw new DatabaseRefusedError('INVALID_STAMP', 'the environment stamp is malformed');
  }
  return { instanceId: parsed.data.instance_id, role: parsed.data.role };
}

/** Decides whether a configured role may use a database carrying `stamp`. */
export function assertStampMatches(stamp: InstanceStamp | null, target: DatabaseTarget): InstanceStamp {
  if (stamp === null) {
    throw new DatabaseRefusedError('UNSTAMPED', 'the database has no environment stamp; initialize it first');
  }
  if (stamp.role !== target.role) {
    throw new DatabaseRefusedError(
      'ROLE_MISMATCH',
      `the database is stamped ${stamp.role} but the configured role is ${target.role}`,
    );
  }
  const expected = target.expectedInstanceId ?? null;
  if (target.role === 'authoritative' && expected === null) {
    throw new DatabaseRefusedError('INSTANCE_ID_REQUIRED', 'the authoritative role requires an explicit instance id');
  }
  if (expected !== null && expected.toLowerCase() !== stamp.instanceId.toLowerCase()) {
    throw new DatabaseRefusedError('INSTANCE_MISMATCH', 'the database instance id differs from the configured one');
  }
  return stamp;
}
