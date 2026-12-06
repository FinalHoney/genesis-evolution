import { win32 as path } from 'node:path';
import { getEnvInsensitive } from '../env.ts';
import type { EnvMap, ProcessTreeTerminator, TerminationResult } from '../types.ts';

export interface CommandOutcome {
  readonly exitCode: number | null;
  readonly output: string;
  readonly error?: string;
}

export interface Win32TerminatorOptions {
  readonly env: EnvMap;
  /** Runs a program with an argument array and no shell. */
  readonly runCommand: (file: string, args: readonly string[]) => Promise<CommandOutcome>;
  readonly isAlive: (pid: number) => boolean;
  readonly sleep: (ms: number) => Promise<void>;
  /** How long to wait for the root process to disappear after taskkill succeeds. */
  readonly confirmTimeoutMs?: number;
  readonly pollIntervalMs?: number;
}

export function taskkillPath(env: EnvMap): string | null {
  const systemRoot = getEnvInsensitive(env, 'SystemRoot') ?? getEnvInsensitive(env, 'windir');
  return systemRoot ? path.join(systemRoot, 'System32', 'taskkill.exe') : null;
}

export function taskkillArgs(pid: number): string[] {
  return ['/PID', String(pid), '/T', '/F'];
}

export function createWin32Terminator(options: Win32TerminatorOptions): ProcessTreeTerminator {
  const confirmTimeoutMs = options.confirmTimeoutMs ?? 5_000;
  const pollIntervalMs = options.pollIntervalMs ?? 25;
  const method = 'taskkill /T /F';

  return {
    async terminate(pid: number): Promise<TerminationResult> {
      const file = taskkillPath(options.env);
      if (file === null) {
        return { confirmed: false, method, detail: 'SystemRoot is not set; taskkill cannot be located.' };
      }
      const outcome = await options.runCommand(file, taskkillArgs(pid));
      if (outcome.exitCode !== 0) {
        // Includes "process not found": once the root is gone its descendants
        // can no longer be enumerated, so nothing can be confirmed about them.
        const reason = outcome.error ?? outcome.output.trim();
        return {
          confirmed: false,
          method,
          detail: `taskkill exited with ${String(outcome.exitCode)}: ${reason}`,
        };
      }
      const deadline = Date.now() + confirmTimeoutMs;
      while (options.isAlive(pid)) {
        if (Date.now() >= deadline) {
          return {
            confirmed: false,
            method,
            detail: `taskkill reported success but process ${pid} is still present.`,
          };
        }
        await options.sleep(pollIntervalMs);
      }
      return { confirmed: true, method, detail: `Process tree rooted at ${pid} terminated.` };
    },
  };
}
