import { readdir } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import type { z } from 'zod';
import {
  ProviderTaskSchema,
  RawProviderResultSchema,
  type AgentProvider,
  type ProviderOutcome,
  type ProviderTask,
  type ProviderUsage,
  type RawProviderResult,
} from './contract.ts';
import type { FailureClass } from './failure.ts';
import { unenforcedRestrictions } from './restrictions.ts';

/** The caller broke the invocation contract. Nothing was sent to the provider. */
export class InvocationPreconditionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvocationPreconditionError';
  }
}

export interface InvokeOptions {
  /** Shared deadline for initialization; execution then has its own budget of the same size. */
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
  /** Absolute path of an existing, empty directory used for this invocation only. */
  readonly workdir: string;
  /** Extra time allowed for a provider to report its own timeout before the outcome is declared unknown. */
  readonly backstopGraceMs?: number;
}

const DEFAULT_BACKSTOP_GRACE_MS = 30_000;

async function assertEmptyWorkdir(workdir: string): Promise<void> {
  if (!isAbsolute(workdir)) {
    throw new InvocationPreconditionError(`Working directory must be an absolute path: ${workdir}`);
  }
  let entries: string[];
  try {
    entries = await readdir(workdir);
  } catch {
    throw new InvocationPreconditionError(`Working directory does not exist: ${workdir}`);
  }
  if (entries.length > 0) {
    throw new InvocationPreconditionError(`Working directory is not empty: ${workdir}`);
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

class BackstopElapsed extends Error {}

async function preflightStep<T>(signal: AbortSignal, run: () => Promise<T>): Promise<T> {
  signal.throwIfAborted();
  let onAbort: (() => void) | undefined;
  try {
    const result = await new Promise<T>((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      run().then(resolve, reject);
    });
    signal.throwIfAborted();
    return result;
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}

async function withBackstop<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new BackstopElapsed()), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The only supported way to run a provider. It fails closed: the provider is
 * not invoked unless it is available, authenticated and able to enforce every
 * required restriction, and its output is discarded unless the run respected
 * the profile and the output matches the schema.
 */
export async function invokeProvider<T>(
  provider: AgentProvider,
  task: ProviderTask,
  outputSchema: z.ZodType<T>,
  options: InvokeOptions,
): Promise<ProviderOutcome<T>> {
  const parsedTask = ProviderTaskSchema.safeParse(task);
  if (!parsedTask.success) {
    throw new InvocationPreconditionError(`Invalid provider task: ${parsedTask.error.message}`);
  }
  if (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0) {
    throw new InvocationPreconditionError('A positive execution timeout is required.');
  }
  const started = performance.now();
  const failed = (
    failureClass: FailureClass,
    message: string,
    usage: ProviderUsage | null = null,
  ): ProviderOutcome<T> => ({
    status: 'failed',
    providerId: provider.id,
    failureClass,
    message,
    usage,
    durationMs: Math.round(performance.now() - started),
  });

  const deadline = new AbortController();
  const signal = options.signal ? AbortSignal.any([deadline.signal, options.signal]) : deadline.signal;
  const timer = setTimeout(() => deadline.abort(), options.timeoutMs);
  let stage: FailureClass | undefined;
  try {
    await preflightStep(signal, () => assertEmptyWorkdir(options.workdir));
    stage = 'UNAVAILABLE';
    const availability = await preflightStep(signal, () => provider.checkAvailability(signal));
    if (!availability.available) return failed('UNAVAILABLE', availability.detail);

    stage = 'AUTH_REQUIRED';
    const auth = await preflightStep(signal, () => provider.checkAuth(signal));
    if (!auth.authenticated) return failed('AUTH_REQUIRED', auth.detail);

    stage = 'RESTRICTION_UNENFORCEABLE';
    const verification = await preflightStep(signal, () =>
      provider.verifyRestrictions(parsedTask.data.restrictions, signal),
    );
    const missing = unenforcedRestrictions(parsedTask.data.restrictions, verification);
    if (missing.length > 0) {
      return failed(
        'RESTRICTION_UNENFORCEABLE',
        `Provider cannot enforce: ${missing.join(', ')}. The provider was not invoked.`,
      );
    }
  } catch (error) {
    if (options.signal?.aborted) return failed('CANCELLED', 'Cancelled before execution.');
    if (deadline.signal.aborted) return failed('TIMEOUT', 'Preflight timed out before execution.');
    if (!stage) throw error;
    return failed(stage, `Provider preflight failed: ${messageOf(error)}. The provider was not invoked.`);
  } finally {
    clearTimeout(timer);
  }

  if (options.signal?.aborted) return failed('CANCELLED', 'Cancelled before execution.');
  if (performance.now() - started >= options.timeoutMs) {
    return failed('TIMEOUT', 'Preflight timed out before execution.');
  }
  let raw: RawProviderResult;
  try {
    const result = await withBackstop(
      provider.execute(parsedTask.data, {
        timeoutMs: options.timeoutMs,
        workdir: options.workdir,
        ...(options.signal ? { signal: options.signal } : {}),
      }),
      options.timeoutMs + (options.backstopGraceMs ?? DEFAULT_BACKSTOP_GRACE_MS),
    );
    const envelope = RawProviderResultSchema.safeParse(result);
    if (!envelope.success) return failed('OUTCOME_UNKNOWN', 'Malformed provider response envelope. Output discarded.');
    raw = envelope.data;
  } catch (error) {
    // The provider may or may not have run, and may still be running.
    const reason =
      error instanceof BackstopElapsed
        ? 'The provider did not report a result or its own timeout.'
        : `The provider adapter threw: ${messageOf(error)}`;
    return failed('OUTCOME_UNKNOWN', reason);
  }

  if (raw.status === 'failed') {
    return failed(raw.failureClass, raw.message, raw.usage);
  }

  const notInForce = parsedTask.data.restrictions.required.filter(
    (restriction) => !raw.enforcedRestrictions.includes(restriction),
  );
  if (notInForce.length > 0) {
    return failed(
      'RESTRICTION_VIOLATION',
      `Provider ran without: ${notInForce.join(', ')}. Output discarded.`,
      raw.usage,
    );
  }
  if (raw.observedViolations.length > 0) {
    const details = raw.observedViolations
      .map((violation) => `${violation.restriction} (${violation.detail})`)
      .join('; ');
    return failed('RESTRICTION_VIOLATION', `Agent acted outside its profile: ${details}. Output discarded.`, raw.usage);
  }

  const parsedOutput = outputSchema.safeParse(raw.output);
  if (!parsedOutput.success) {
    return failed('INVALID_OUTPUT', `Output does not match the schema: ${parsedOutput.error.message}`, raw.usage);
  }

  return {
    status: 'succeeded',
    providerId: provider.id,
    output: parsedOutput.data,
    usage: raw.usage,
    enforcedRestrictions: raw.enforcedRestrictions,
    durationMs: Math.round(performance.now() - started),
  };
}
