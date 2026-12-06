import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('defaults to the development role and has no default database or data directory', () => {
    expect(loadConfig({})).toEqual({ role: 'development', dataDir: null, databaseUrl: null });
    expect(loadConfig({ GENESIS_EVOLUTION_ROLE: '', DATABASE_URL: '', GENESIS_EVOLUTION_DATA_DIR: '' })).toEqual({
      role: 'development',
      dataDir: null,
      databaseUrl: null,
    });
  });

  it('accepts a complete, valid configuration', () => {
    const dataDir = resolve('genesis-evolution-data');

    expect(
      loadConfig({
        GENESIS_EVOLUTION_ROLE: 'test',
        GENESIS_EVOLUTION_DATA_DIR: dataDir,
        DATABASE_URL: 'postgresql://genesis_evolution@127.0.0.1:5432/genesis_evolution_test',
      }),
    ).toEqual({
      role: 'test',
      dataDir,
      databaseUrl: 'postgresql://genesis_evolution@127.0.0.1:5432/genesis_evolution_test',
    });
  });

  it.each([
    ['an unknown role', { GENESIS_EVOLUTION_ROLE: 'production' }, 'GENESIS_EVOLUTION_ROLE'],
    ['a relative data directory', { GENESIS_EVOLUTION_DATA_DIR: 'relative/data' }, 'GENESIS_EVOLUTION_DATA_DIR'],
    ['a database URL that is not PostgreSQL', { DATABASE_URL: 'mysql://user:hunter2@host/db' }, 'DATABASE_URL'],
  ])('rejects %s without echoing the value', (_label, env, variable) => {
    let message = '';
    try {
      loadConfig(env);
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      message = (error as Error).message;
    }

    expect(message).toContain(variable);
    expect(message).not.toContain('hunter2');
  });
});
