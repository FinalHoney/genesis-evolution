import type { EnvMap, ResolvedExecutable } from '@genesis-evolution/platform';

/** Programs that reach a real, subscription-backed provider. */
export const REAL_PROVIDER_PROGRAMS = ['codex', 'agy', 'antigravity', 'copilot'] as const;

export const ALLOW_REAL_PROVIDERS_ENV = 'GENESIS_EVOLUTION_ALLOW_REAL_PROVIDERS';

export class RealProviderSpawnBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RealProviderSpawnBlockedError';
  }
}

export type SpawnGuardDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly provider: string; readonly reason: string };

function segments(file: string): string[] {
  return file.split(/[\\/]/).filter((segment) => segment !== '');
}

function programName(file: string): string {
  const base = segments(file).pop() ?? '';
  return base.replace(/\.(exe|com|cmd|bat|ps1|js|cjs|mjs)$/i, '').toLowerCase();
}

/** Names of the npm packages a path passes through, e.g. `@vendor` and `tool` for node_modules/@vendor/tool. */
function packageNames(file: string): string[] {
  const parts = segments(file);
  const names: string[] = [];
  parts.forEach((part, index) => {
    if (part !== 'node_modules') return;
    const first = parts[index + 1];
    if (first === undefined) return;
    names.push(first.toLowerCase());
    const second = parts[index + 2];
    if (first.startsWith('@') && second !== undefined) names.push(second.toLowerCase());
  });
  return names;
}

export function detectRealProvider(executable: ResolvedExecutable): string | null {
  const names = new Set([
    programName(executable.requested),
    programName(executable.command),
    programName(executable.foundAt),
    ...executable.prefixArgs.flatMap((argument) => [programName(argument), ...packageNames(argument)]),
  ]);
  return REAL_PROVIDER_PROGRAMS.find((program) => names.has(program)) ?? null;
}

function isTestEnvironment(env: EnvMap): boolean {
  return Boolean(env['VITEST']) || env['NODE_ENV'] === 'test';
}

/**
 * Decides whether a program may be started. Real provider programs are refused
 * unless the operator opted in, and are always refused while tests run.
 *
 * This is a safety net against accidents, not a security boundary: it looks at
 * the resolved program, not at the caller's arguments.
 */
export function evaluateSpawnGuard(executable: ResolvedExecutable, env: EnvMap): SpawnGuardDecision {
  const provider = detectRealProvider(executable);
  if (provider === null) return { allowed: true };
  if (isTestEnvironment(env)) {
    return {
      allowed: false,
      provider,
      reason: `Refusing to start "${provider}": automated tests never invoke real providers.`,
    };
  }
  if (env[ALLOW_REAL_PROVIDERS_ENV] !== '1') {
    return {
      allowed: false,
      provider,
      reason: `Refusing to start "${provider}": set ${ALLOW_REAL_PROVIDERS_ENV}=1 to allow real providers.`,
    };
  }
  return { allowed: true };
}
