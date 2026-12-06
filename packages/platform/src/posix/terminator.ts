import type { ProcessTreeTerminator, TerminationResult } from '../types.ts';

export interface PosixTerminatorOptions {
  /** Same contract as process.kill; a negative pid addresses a process group. */
  readonly kill: (pid: number, signal: NodeJS.Signals | 0) => void;
  readonly sleep: (ms: number) => Promise<void>;
  /** Time allowed for a clean exit after SIGTERM. */
  readonly graceMs?: number;
  /** Time allowed for the group to disappear after SIGKILL. */
  readonly killWaitMs?: number;
  readonly pollIntervalMs?: number;
}

/**
 * Terminates the process group led by `pid`. The spawner starts every child as
 * a group leader, so the group contains its descendants unless one of them
 * deliberately moved to a new session, which cannot be detected from here.
 */
export function createPosixTerminator(options: PosixTerminatorOptions): ProcessTreeTerminator {
  const graceMs = options.graceMs ?? 2_000;
  const killWaitMs = options.killWaitMs ?? 3_000;
  const pollIntervalMs = options.pollIntervalMs ?? 25;
  const method = 'process group SIGTERM then SIGKILL';

  /** Returns false when the group no longer exists. */
  function signalGroup(pid: number, signal: NodeJS.Signals | 0): boolean {
    try {
      options.kill(-pid, signal);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false;
      throw error;
    }
  }

  async function waitUntilGone(pid: number, timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if (!signalGroup(pid, 0)) return true;
      if (Date.now() >= deadline) return false;
      await options.sleep(pollIntervalMs);
    }
  }

  return {
    async terminate(pid: number): Promise<TerminationResult> {
      try {
        if (!signalGroup(pid, 'SIGTERM')) {
          return { confirmed: true, method, detail: `Process group ${pid} no longer exists.` };
        }
        if (await waitUntilGone(pid, graceMs)) {
          return { confirmed: true, method, detail: `Process group ${pid} exited after SIGTERM.` };
        }
        signalGroup(pid, 'SIGKILL');
        if (await waitUntilGone(pid, killWaitMs)) {
          return { confirmed: true, method, detail: `Process group ${pid} exited after SIGKILL.` };
        }
        return {
          confirmed: false,
          method,
          detail: `Process group ${pid} is still present after SIGKILL.`,
        };
      } catch (error) {
        return {
          confirmed: false,
          method,
          detail: `Signalling process group ${pid} failed: ${(error as Error).message}`,
        };
      }
    },
  };
}
