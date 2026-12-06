import type { ChildProcess } from 'node:child_process';
import type { Platform, ResolvedExecutable, TerminationResult } from '@genesis-evolution/platform';
import { evaluateSpawnGuard, RealProviderSpawnBlockedError } from './spawn-guard.ts';

export interface SubprocessRequest {
  readonly executable: ResolvedExecutable;
  /** Passed as an argument array. Never interpolated into a shell command. */
  readonly args: readonly string[];
  readonly cwd: string;
  /** The complete environment of the child. */
  readonly env: Readonly<Record<string, string>>;
  readonly stdin?: string;
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
  /** Per-stream capture limit. Output beyond it is dropped and flagged. */
  readonly maxOutputBytes?: number;
}

export interface SubprocessResult {
  readonly status: 'exited' | 'timed_out' | 'cancelled' | 'spawn_failed';
  readonly exitCode: number | null;
  readonly exitSignal: string | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly stdoutTruncated: boolean;
  readonly stderrTruncated: boolean;
  readonly durationMs: number;
  /** Present whenever the run was stopped by a timeout or a cancellation. */
  readonly termination: TerminationResult | null;
  readonly error: string | null;
}

export const DEFAULT_MAX_OUTPUT_BYTES = 8 * 1024 * 1024;

/** How long to wait for output streams to close once the process tree is gone. */
const DRAIN_AFTER_TERMINATION_MS = 2_000;
/** How long to wait for output streams to close when the process had already exited by the deadline. */
const DRAIN_AFTER_EXIT_MS = 250;

class BoundedCapture {
  readonly #limit: number;
  readonly #chunks: Buffer[] = [];
  #size = 0;
  truncated = false;

  constructor(limit: number) {
    this.#limit = limit;
  }

  push(chunk: Buffer): void {
    const room = this.#limit - this.#size;
    if (chunk.length > room) this.truncated = true;
    if (room <= 0) return;
    const kept = chunk.length > room ? chunk.subarray(0, room) : chunk;
    this.#chunks.push(kept);
    this.#size += kept.length;
  }

  text(): string {
    return Buffer.concat(this.#chunks).toString('utf8');
  }
}

function delay(ms: number): Promise<false> {
  return new Promise((resolve) => setTimeout(() => resolve(false), ms));
}

/**
 * Runs one program to completion, a timeout or a cancellation, and reports
 * whether the process tree was confirmed stopped. Operating-system differences
 * are entirely inside the Platform.
 */
export async function runSubprocess(platform: Platform, request: SubprocessRequest): Promise<SubprocessResult> {
  const decision = evaluateSpawnGuard(request.executable, process.env);
  if (!decision.allowed) throw new RealProviderSpawnBlockedError(decision.reason);

  const started = performance.now();
  const stdout = new BoundedCapture(request.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES);
  const stderr = new BoundedCapture(request.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES);

  const result = (
    status: SubprocessResult['status'],
    child: ChildProcess | null,
    termination: TerminationResult | null,
    error: string | null,
  ): SubprocessResult => ({
    status,
    exitCode: child?.exitCode ?? null,
    exitSignal: child?.signalCode ?? null,
    stdout: stdout.text(),
    stderr: stderr.text(),
    stdoutTruncated: stdout.truncated,
    stderrTruncated: stderr.truncated,
    durationMs: Math.round(performance.now() - started),
    termination,
    error,
  });

  if (request.signal?.aborted) {
    return result(
      'cancelled',
      null,
      { confirmed: true, method: 'not started', detail: 'Cancelled before the process was started.' },
      null,
    );
  }

  let child: ChildProcess;
  try {
    child = platform.spawner.spawn({
      command: request.executable.command,
      args: [...request.executable.prefixArgs, ...request.args],
      cwd: request.cwd,
      env: request.env,
    });
  } catch (error) {
    return result('spawn_failed', null, null, (error as Error).message);
  }

  return new Promise<SubprocessResult>((resolve) => {
    let settled = false;
    let stopping = false;

    const closed = new Promise<true>((resolveClosed) => {
      child.once('close', () => resolveClosed(true));
    });

    const settle = (outcome: SubprocessResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      request.signal?.removeEventListener('abort', onAbort);
      if (outcome.status !== 'exited') {
        // Do not let streams held open by a surviving descendant keep this process alive.
        child.stdout?.destroy();
        child.stderr?.destroy();
        child.unref();
      }
      resolve(outcome);
    };

    const stop = async (reason: 'timed_out' | 'cancelled'): Promise<void> => {
      if (settled || stopping) return;
      stopping = true;

      let termination: TerminationResult;
      if (child.pid === undefined) {
        termination = { confirmed: true, method: 'not started', detail: 'The process never started.' };
      } else if (child.exitCode !== null || child.signalCode !== null) {
        // The process ended by itself right at the deadline.
        if (await Promise.race([closed, delay(DRAIN_AFTER_EXIT_MS)])) {
          settle(result('exited', child, null, null));
          return;
        }
        termination = {
          confirmed: false,
          method: 'none',
          detail: 'The process exited but its output streams stayed open; a descendant may still be running.',
        };
      } else {
        try {
          termination = await platform.terminator.terminate(child.pid);
        } catch (error) {
          termination = {
            confirmed: false,
            method: 'failed',
            detail: `Termination failed: ${(error as Error).message}`,
          };
        }
        await Promise.race([closed, delay(DRAIN_AFTER_TERMINATION_MS)]);
      }
      settle(result(reason, child, termination, null));
    };

    const onAbort = (): void => {
      void stop('cancelled');
    };
    const timer = setTimeout(() => {
      void stop('timed_out');
    }, request.timeoutMs);
    request.signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout?.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.stderr?.on('data', (chunk: Buffer) => stderr.push(chunk));
    // The child may exit without reading its input.
    child.stdin?.on('error', () => {});

    child.once('error', (error) => {
      if (child.pid === undefined) settle(result('spawn_failed', child, null, error.message));
    });
    child.once('close', () => {
      if (!stopping) settle(result('exited', child, null, null));
    });

    child.stdin?.end(request.stdin ?? '');
  });
}
