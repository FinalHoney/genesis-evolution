import { describe, expect, it } from 'vitest';
import { driverOptions } from './database.ts';
import {
  assertDatabaseUrlAllowed,
  assertStampMatches,
  DatabaseRefusedError,
  GENESIS_SCHEMA,
  parseStampRows,
  type DatabaseRefusal,
} from './policy.ts';

const ID = '6f1c2b0e-7d4a-4c1e-9a55-3b8e2f0d9c11';
const OTHER_ID = '0a7b3c1d-2e4f-4a6b-8c9d-0e1f2a3b4c5d';

function refusal(action: () => unknown): DatabaseRefusal | 'no refusal' {
  try {
    action();
  } catch (error) {
    if (error instanceof DatabaseRefusedError) {
      expect(error.message).not.toContain('hunter2');
      return error.reason;
    }
    throw error;
  }
  return 'no refusal';
}

describe('assertDatabaseUrlAllowed', () => {
  it.each([
    'postgresql://genesis:hunter2@127.0.0.1:55432/genesis_evolution_dev',
    'postgres://genesis:hunter2@localhost/genesis_evolution_dev',
    'postgresql://genesis@[::1]:55432/genesis_evolution_dev?sslmode=disable',
    'postgresql://genesis@127.0.0.2/genesis_evolution_dev',
  ])('allows loopback for development and test: %s', (url) => {
    expect(assertDatabaseUrlAllowed('development', url).database).toBe('genesis_evolution_dev');
    expect(assertDatabaseUrlAllowed('test', url).database).toBe('genesis_evolution_dev');
  });

  it.each([
    ['a remote host', 'postgresql://genesis:hunter2@db.example.com/genesis', 'HOST_NOT_ALLOWED'],
    ['a LAN address', 'postgresql://genesis:hunter2@192.168.1.20:5432/genesis', 'HOST_NOT_ALLOWED'],
    ['a look-alike host name', 'postgresql://genesis:hunter2@127.0.0.1.example.com/genesis', 'HOST_NOT_ALLOWED'],
    ['a host override parameter', 'postgresql://genesis:hunter2@localhost/genesis?host=db.example.com', 'HOST_NOT_ALLOWED'],
    ['a hostaddr override parameter', 'postgresql://genesis:hunter2@localhost/genesis?hostaddr=10.0.0.5', 'HOST_NOT_ALLOWED'],
    ['a service override parameter', 'postgresql://genesis:hunter2@localhost/genesis?service=prod', 'HOST_NOT_ALLOWED'],
    ['no database name', 'postgresql://genesis:hunter2@localhost:5432', 'INVALID_DATABASE_URL'],
    ['another protocol', 'mysql://genesis:hunter2@localhost/genesis', 'INVALID_DATABASE_URL'],
    ['an unparsable string', 'hunter2', 'INVALID_DATABASE_URL'],
  ] as const)('refuses %s for development and test', (_label, url, reason) => {
    expect(refusal(() => assertDatabaseUrlAllowed('development', url))).toBe(reason);
    expect(refusal(() => assertDatabaseUrlAllowed('test', url))).toBe(reason);
  });

  it('refuses a missing connection string for every role, with no default', () => {
    for (const role of ['development', 'test', 'authoritative'] as const) {
      expect(refusal(() => assertDatabaseUrlAllowed(role, null))).toBe('NO_DATABASE_URL');
      expect(refusal(() => assertDatabaseUrlAllowed(role, ''))).toBe('NO_DATABASE_URL');
    }
  });

  it('lets only the authoritative role name a remote host', () => {
    expect(assertDatabaseUrlAllowed('authoritative', 'postgresql://genesis@db.example.com/genesis').host).toBe('db.example.com');
  });
});

describe('assertDatabaseUrlAllowed normalization (one interpretation for policy and driver)', () => {
  it('unbrackets IPv6 loopback so the driver receives a usable host', () => {
    const target = assertDatabaseUrlAllowed('test', 'postgresql://genesis:hunter2@[::1]:55432/genesis_dev');
    expect(target).toEqual({ host: '::1', port: 55432, database: 'genesis_dev', username: 'genesis', password: 'hunter2', ssl: false });
    const options = driverOptions(target, 1);
    expect(options.host).toEqual(['::1']);
    expect(options.port).toEqual([55432]);
  });

  it('percent-decodes the database name, user and password once, and the driver gets the decoded values', () => {
    const target = assertDatabaseUrlAllowed('test', 'postgresql://gen%65sis:p%40ss%2Fword@LOCALHOST/genesis%5Fdev%20one');
    expect(target).toMatchObject({ host: 'localhost', port: 5432, database: 'genesis_dev one', username: 'genesis', password: 'p@ss/word' });
    expect(driverOptions(target, 1)).toMatchObject({ database: 'genesis_dev one', username: 'genesis', password: 'p@ss/word' });
  });

  it.each([
    ['malformed encoding in the database name', 'postgresql://genesis:hunter2@localhost/genesis%E0%A4%A'],
    ['malformed encoding in the user name', 'postgresql://gen%ZZ:hunter2@localhost/genesis'],
    ['malformed encoding in the password', 'postgresql://genesis:hunter2%E0%A4%A@localhost/genesis'],
    ['an encoded NUL in the database name', 'postgresql://genesis:hunter2@localhost/genesis%00evil'],
    ['an encoded slash in the database name', 'postgresql://genesis:hunter2@localhost/a%2Fb'],
    ['no user name', 'postgresql://localhost/genesis'],
    ['port zero', 'postgresql://genesis:hunter2@localhost:0/genesis'],
    ['a fragment', 'postgresql://genesis:hunter2@localhost/genesis#x'],
  ])('refuses %s with a controlled, sanitized error', (_label, url) => {
    expect(refusal(() => assertDatabaseUrlAllowed('test', url))).toBe('INVALID_DATABASE_URL');
  });

  it.each([
    ['multiple hosts', 'postgresql://genesis:hunter2@localhost,db.example.com/genesis', 'HOST_NOT_ALLOWED'],
    ['a percent-encoded host', 'postgresql://genesis:hunter2@127.0.0%2e1/genesis', 'HOST_NOT_ALLOWED'],
    ['a short IPv4 form', 'postgresql://genesis:hunter2@127.1/genesis', 'HOST_NOT_ALLOWED'],
    ['an out-of-range octet', 'postgresql://genesis:hunter2@127.0.0.256/genesis', 'HOST_NOT_ALLOWED'],
    ['target_session_attrs', 'postgresql://genesis:hunter2@localhost/genesis?target_session_attrs=read-write', 'HOST_NOT_ALLOWED'],
    ['search_path', 'postgresql://genesis:hunter2@localhost/genesis?search_path=decoy', 'UNSUPPORTED_CONNECTION_OPTION'],
    ['options', 'postgresql://genesis:hunter2@localhost/genesis?options=-c%20search_path%3Ddecoy', 'UNSUPPORTED_CONNECTION_OPTION'],
    ['application_name', 'postgresql://genesis:hunter2@localhost/genesis?application_name=x', 'UNSUPPORTED_CONNECTION_OPTION'],
    ['an unknown sslmode', 'postgresql://genesis:hunter2@localhost/genesis?sslmode=allow', 'UNSUPPORTED_CONNECTION_OPTION'],
    ['a repeated sslmode', 'postgresql://genesis:hunter2@localhost/genesis?sslmode=disable&sslmode=require', 'UNSUPPORTED_CONNECTION_OPTION'],
  ] as const)('refuses %s', (_label, url, reason) => {
    expect(refusal(() => assertDatabaseUrlAllowed('test', url))).toBe(reason);
  });

  it('accepts sslmode and passes it to the driver explicitly', () => {
    expect(assertDatabaseUrlAllowed('test', 'postgresql://g@localhost/d?sslmode=disable').ssl).toBe(false);
    expect(assertDatabaseUrlAllowed('test', 'postgresql://g@localhost/d?sslmode=require').ssl).toBe('require');
  });

  it('pins the driver to the Genesis schema and ignores PG* environment defaults', () => {
    const options = driverOptions(assertDatabaseUrlAllowed('test', 'postgresql://g@localhost/d'), 2);
    expect(options.connection).toEqual({ application_name: 'genesis-evolution', search_path: GENESIS_SCHEMA });
    expect(options).toMatchObject({ ssl: false, debug: false, prepare: true, max: 2 });
  });
});

describe('parseStampRows', () => {
  it('returns null for an unstamped database and the stamp for one valid row', () => {
    expect(parseStampRows([])).toBeNull();
    expect(parseStampRows([{ instance_id: ID, role: 'development' }])).toEqual({ instanceId: ID, role: 'development' });
  });

  it.each([
    ['an unknown role', [{ instance_id: ID, role: 'production' }]],
    ['a role with different case', [{ instance_id: ID, role: 'Test' }]],
    ['a non-string role', [{ instance_id: ID, role: true }]],
    ['a malformed instance id', [{ instance_id: 'not-a-uuid', role: 'test' }]],
    ['a missing field', [{ role: 'test' }]],
    ['two rows', [{ instance_id: ID, role: 'test' }, { instance_id: OTHER_ID, role: 'test' }]],
  ])('refuses %s', (_label, rows) => {
    expect(refusal(() => parseStampRows(rows))).toBe('INVALID_STAMP');
  });
});

describe('assertStampMatches', () => {
  const url = 'postgresql://genesis@localhost/genesis';

  it('accepts a matching role, with or without an expected instance id', () => {
    const stamp = { instanceId: ID, role: 'development' } as const;
    expect(assertStampMatches(stamp, { role: 'development', databaseUrl: url })).toBe(stamp);
    expect(assertStampMatches(stamp, { role: 'development', databaseUrl: url, expectedInstanceId: ID.toUpperCase() })).toBe(stamp);
  });

  it.each([
    ['an unstamped database', null, { role: 'development' }, 'UNSTAMPED'],
    ['development against a test database', { instanceId: ID, role: 'test' }, { role: 'development' }, 'ROLE_MISMATCH'],
    ['test against a development database', { instanceId: ID, role: 'development' }, { role: 'test' }, 'ROLE_MISMATCH'],
    ['development against an authoritative database', { instanceId: ID, role: 'authoritative' }, { role: 'development' }, 'ROLE_MISMATCH'],
    ['test against an authoritative database', { instanceId: ID, role: 'authoritative' }, { role: 'test' }, 'ROLE_MISMATCH'],
    ['authoritative against a development database', { instanceId: ID, role: 'development' }, { role: 'authoritative', expectedInstanceId: ID }, 'ROLE_MISMATCH'],
    ['authoritative without an explicit instance id', { instanceId: ID, role: 'authoritative' }, { role: 'authoritative' }, 'INSTANCE_ID_REQUIRED'],
    ['a different instance id', { instanceId: ID, role: 'development' }, { role: 'development', expectedInstanceId: OTHER_ID }, 'INSTANCE_MISMATCH'],
  ] as const)('refuses %s', (_label, stamp, target, reason) => {
    expect(refusal(() => assertStampMatches(stamp, { databaseUrl: url, ...target }))).toBe(reason);
  });
});
