import { describe, expect, it } from 'vitest';
import {
  assertDatabaseUrlAllowed,
  assertStampMatches,
  DatabaseRefusedError,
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
    expect(assertDatabaseUrlAllowed('development', url)).toBe('genesis_evolution_dev');
    expect(assertDatabaseUrlAllowed('test', url)).toBe('genesis_evolution_dev');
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
    expect(assertDatabaseUrlAllowed('authoritative', 'postgresql://genesis@db.example.com/genesis')).toBe('genesis');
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
