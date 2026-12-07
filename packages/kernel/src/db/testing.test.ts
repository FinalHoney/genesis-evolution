import { describe, expect, it } from 'vitest';
import { DatabaseRefusedError } from './policy.ts';
import { REQUIRE_DATABASE_TESTS_VARIABLE, TEST_SERVER_URL_VARIABLE, testServerUrl } from './testing.ts';

describe('testServerUrl', () => {
  it('skips database tests when no server is configured and they are not required', () => {
    expect(testServerUrl({})).toBeNull();
    expect(testServerUrl({ [TEST_SERVER_URL_VARIABLE]: '' })).toBeNull();
  });

  it('fails instead of skipping when database tests are required', () => {
    expect(() => testServerUrl({ [REQUIRE_DATABASE_TESTS_VARIABLE]: '1' })).toThrow(TEST_SERVER_URL_VARIABLE);
  });

  it('accepts only a loopback test server', () => {
    const local = 'postgresql://genesis:secret@127.0.0.1:55432/postgres';
    expect(testServerUrl({ [TEST_SERVER_URL_VARIABLE]: local })).toBe(local);
    expect(() => testServerUrl({ [TEST_SERVER_URL_VARIABLE]: 'postgresql://genesis@db.example.com/postgres' })).toThrow(
      DatabaseRefusedError,
    );
  });
});
