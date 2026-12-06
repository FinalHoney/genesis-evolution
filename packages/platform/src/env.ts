import type { EnvMap } from './types.ts';

/** Looks a variable up ignoring case, as Windows does. */
export function getEnvInsensitive(env: EnvMap, name: string): string | undefined {
  const wanted = name.toUpperCase();
  for (const [key, value] of Object.entries(env)) {
    if (key.toUpperCase() === wanted && value !== undefined) return value;
  }
  return undefined;
}

export function pickEnv(
  source: EnvMap,
  keys: readonly string[],
  caseInsensitive: boolean,
): Record<string, string> {
  const wanted = new Set(caseInsensitive ? keys.map((key) => key.toUpperCase()) : keys);
  const picked: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    if (wanted.has(caseInsensitive ? key.toUpperCase() : key)) picked[key] = value;
  }
  return picked;
}
