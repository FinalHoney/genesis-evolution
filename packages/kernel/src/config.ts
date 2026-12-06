import { isAbsolute } from 'node:path';
import { z } from 'zod';

export const ENVIRONMENT_ROLES = ['development', 'test', 'authoritative'] as const;
export type EnvironmentRole = (typeof ENVIRONMENT_ROLES)[number];

export interface GenesisConfig {
  readonly role: EnvironmentRole;
  /** Runtime data location. Null until a component that needs it is configured (from M4). */
  readonly dataDir: string | null;
  /** There is deliberately no default, so nothing can connect to a database by accident. */
  readonly databaseUrl: string | null;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

function isPostgresUrl(value: string): boolean {
  try {
    return ['postgres:', 'postgresql:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const emptyAsUnset = (value: unknown): unknown => (value === '' ? undefined : value);

const EnvSchema = z.object({
  GENESIS_ROLE: z.preprocess(emptyAsUnset, z.enum(ENVIRONMENT_ROLES).default('development')),
  GENESIS_DATA_DIR: z.preprocess(
    emptyAsUnset,
    z.string().refine(isAbsolute, { message: 'must be an absolute path' }).optional(),
  ),
  DATABASE_URL: z.preprocess(
    emptyAsUnset,
    z.string().refine(isPostgresUrl, { message: 'must be a postgres:// or postgresql:// URL' }).optional(),
  ),
});

/** Reads configuration from environment variables. Values are never echoed in error messages. */
export function loadConfig(env: Readonly<Record<string, string | undefined>>): GenesisConfig {
  const parsed = EnvSchema.safeParse({
    GENESIS_ROLE: env['GENESIS_ROLE'],
    GENESIS_DATA_DIR: env['GENESIS_DATA_DIR'],
    DATABASE_URL: env['DATABASE_URL'],
  });
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new ConfigError(`Invalid Genesis configuration. ${problems.join('; ')}`);
  }
  return {
    role: parsed.data.GENESIS_ROLE,
    dataDir: parsed.data.GENESIS_DATA_DIR ?? null,
    databaseUrl: parsed.data.DATABASE_URL ?? null,
  };
}
