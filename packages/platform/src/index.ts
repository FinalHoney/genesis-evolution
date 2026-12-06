import { createPosixPlatform } from './posix/index.ts';
import type { EnvMap, Platform } from './types.ts';
import { createWin32Platform } from './win32/index.ts';

export class UnsupportedPlatformError extends Error {
  constructor(nodePlatform: string) {
    super(`Genesis Evolution has no platform implementation for "${nodePlatform}".`);
    this.name = 'UnsupportedPlatformError';
  }
}

/**
 * The single place where the operating system is inspected. Everything else
 * receives a Platform and stays free of operating-system branches.
 */
export function createPlatform(
  nodePlatform: string = process.platform,
  env: EnvMap = process.env,
): Platform {
  switch (nodePlatform) {
    case 'win32':
      return createWin32Platform(env);
    case 'linux':
    case 'darwin':
      return createPosixPlatform();
    default:
      throw new UnsupportedPlatformError(nodePlatform);
  }
}

export type {
  DurabilityOutcome,
  EnvMap,
  ExecutableLocator,
  ExecutableResolution,
  FsDurability,
  FsProbe,
  Platform,
  PlatformId,
  ProcessSpawner,
  ProcessTreeTerminator,
  ResolvedExecutable,
  SpawnRequest,
  TerminationResult,
} from './types.ts';
export { getEnvInsensitive } from './env.ts';
export { isProcessAlive } from './node-io.ts';
export { createPosixLocator } from './posix/locator.ts';
export { createPosixTerminator } from './posix/terminator.ts';
export { createWin32Locator, parseNpmCmdShim } from './win32/locator.ts';
export { createWin32Terminator, taskkillArgs, taskkillPath } from './win32/terminator.ts';
