import { z } from 'zod';
import type { EnvironmentRole } from '../config.ts';
import { STAMP_ROLES } from './schema.ts';

export type DatabaseRefusal =
  | 'NO_DATABASE_URL'
  | 'INVALID_DATABASE_URL'
  | 'HOST_NOT_ALLOWED'
  | 'AUTHORITATIVE_NOT_DESIGNATED'
  | 'INSTANCE_ID_REQUIRED'
  | 'UNSTAMPED'
  | 'INVALID_STAMP'
  | 'ROLE_MISMATCH'
  | 'INSTANCE_MISMATCH'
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

const LOOPBACK_HOSTS = new Set(['localhost', '[::1]']);
// libpq-style parameters that can redirect a connection away from the URL's host.
const REDIRECTING_PARAMS = ['host', 'hostaddr', 'service', 'servicefile', 'target_session_attrs'];

function isLoopback(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return LOOPBACK_HOSTS.has(host) || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
}

/**
 * Checks a connection string before anything connects. `development` and `test` may only reach
 * a database on this machine's loopback interface, so they can never touch an authoritative
 * database on another host. Returns the database name.
 */
export function assertDatabaseUrlAllowed(role: EnvironmentRole, databaseUrl: string | null): string {
  if (databaseUrl === null || databaseUrl === '') {
    throw new DatabaseRefusedError('NO_DATABASE_URL', 'no database connection string is configured; there is no default');
  }
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new DatabaseRefusedError('INVALID_DATABASE_URL', 'the database connection string is not a valid URL');
  }
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new DatabaseRefusedError('INVALID_DATABASE_URL', 'the database connection string must use postgres:// or postgresql://');
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (url.hostname === '' || database === '' || database.includes('/')) {
    throw new DatabaseRefusedError('INVALID_DATABASE_URL', 'the database connection string must name a host and a database explicitly');
  }
  const redirecting = REDIRECTING_PARAMS.filter((param) => url.searchParams.has(param));
  if (redirecting.length > 0) {
    throw new DatabaseRefusedError('HOST_NOT_ALLOWED', `connection parameters ${redirecting.join(', ')} are not accepted`);
  }
  if (role !== 'authoritative' && !isLoopback(url.hostname)) {
    throw new DatabaseRefusedError('HOST_NOT_ALLOWED', `the ${role} role may only connect to a loopback address`);
  }
  return database;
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
