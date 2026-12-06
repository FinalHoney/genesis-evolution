import type {
  AgentProvider,
  AuthStatus,
  AvailabilityStatus,
  ExecuteOptions,
  ObservedViolation,
  ProviderTask,
  ProviderUsage,
  RawProviderResult,
} from '../contract.ts';
import type { FailureClass } from '../failure.ts';
import {
  RESTRICTIONS,
  type Restriction,
  type RestrictionProfile,
  type RestrictionVerification,
} from '../restrictions.ts';

export type MockBehaviour =
  | {
      readonly type: 'succeed';
      readonly output: unknown;
      readonly usage?: ProviderUsage;
      /** Defaults to every restriction the task requires. */
      readonly enforcedRestrictions?: readonly Restriction[];
      readonly observedViolations?: readonly ObservedViolation[];
    }
  | {
      readonly type: 'fail';
      readonly failureClass: FailureClass;
      readonly message?: string;
      readonly usage?: ProviderUsage;
    }
  /** Runs until the timeout or a cancellation. */
  | { readonly type: 'hang'; readonly terminationConfirmed?: boolean }
  | { readonly type: 'throw'; readonly message?: string }
  /** Ignores both timeout and cancellation, like a broken adapter. */
  | { readonly type: 'never_settle' };

export interface MockProviderOptions {
  readonly id?: string;
  readonly available?: boolean;
  readonly authenticated?: boolean;
  /** Restrictions the mock claims it can enforce. Defaults to all. */
  readonly enforceable?: readonly Restriction[];
  /** Behaviours consumed one per call, in order. */
  readonly script?: readonly MockBehaviour[];
  /** Used once the script is exhausted. Must be a pure function for the mock to stay deterministic. */
  readonly respond?: (task: ProviderTask, callIndex: number) => MockBehaviour;
}

export interface MockInvocation {
  readonly callIndex: number;
  readonly task: ProviderTask;
  readonly workdir: string;
  readonly timeoutMs: number;
  readonly behaviour: MockBehaviour['type'];
}

/**
 * Deterministic provider for automated tests. It never starts a process and
 * never contacts a network. With the same script and the same tasks it gives
 * the same results in the same order.
 */
export class MockProvider implements AgentProvider {
  readonly id: string;
  readonly invocations: MockInvocation[] = [];
  readonly #options: MockProviderOptions;

  constructor(options: MockProviderOptions = {}) {
    this.id = options.id ?? 'mock';
    this.#options = options;
  }

  /** Number of times a task was actually handed to the provider. */
  get executeCount(): number {
    return this.invocations.length;
  }

  async checkAvailability(): Promise<AvailabilityStatus> {
    const available = this.#options.available ?? true;
    return { available, version: 'mock-1', detail: available ? 'Mock provider.' : 'Mock scripted as unavailable.' };
  }

  async checkAuth(): Promise<AuthStatus> {
    const authenticated = this.#options.authenticated ?? true;
    return { authenticated, detail: authenticated ? 'Mock provider.' : 'Mock scripted as signed out.' };
  }

  async verifyRestrictions(profile: RestrictionProfile): Promise<RestrictionVerification> {
    const enforceable = this.#options.enforceable ?? RESTRICTIONS;
    return {
      controls: profile.required.map((restriction) => ({
        restriction,
        enforced: enforceable.includes(restriction),
        control: enforceable.includes(restriction)
          ? 'The mock performs no actions.'
          : 'Mock scripted as unable to enforce this restriction.',
      })),
    };
  }

  async execute(task: ProviderTask, options: ExecuteOptions): Promise<RawProviderResult> {
    const callIndex = this.invocations.length;
    const behaviour: MockBehaviour = this.#options.script?.[callIndex] ??
      this.#options.respond?.(task, callIndex) ?? {
        type: 'fail',
        failureClass: 'PROVIDER_ERROR',
        message: `Mock provider has no scripted behaviour for call ${callIndex}.`,
      };
    this.invocations.push({
      callIndex,
      task,
      workdir: options.workdir,
      timeoutMs: options.timeoutMs,
      behaviour: behaviour.type,
    });

    switch (behaviour.type) {
      case 'succeed':
        return {
          status: 'completed',
          output: behaviour.output,
          usage: behaviour.usage ?? null,
          enforcedRestrictions: behaviour.enforcedRestrictions ?? task.restrictions.required,
          observedViolations: behaviour.observedViolations ?? [],
        };
      case 'fail':
        return {
          status: 'failed',
          failureClass: behaviour.failureClass,
          message: behaviour.message ?? `Mock scripted failure: ${behaviour.failureClass}.`,
          usage: behaviour.usage ?? null,
        };
      case 'throw':
        throw new Error(behaviour.message ?? 'Mock scripted exception.');
      case 'never_settle':
        return new Promise<RawProviderResult>(() => {});
      case 'hang':
        return this.#hang(options, behaviour.terminationConfirmed ?? true);
    }
  }

  #hang(options: ExecuteOptions, terminationConfirmed: boolean): Promise<RawProviderResult> {
    return new Promise((resolve) => {
      const finish = (stopped: 'TIMEOUT' | 'CANCELLED') => {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', onAbort);
        resolve({
          status: 'failed',
          failureClass: terminationConfirmed ? stopped : 'OUTCOME_UNKNOWN',
          message: terminationConfirmed
            ? `Mock stopped: ${stopped}.`
            : `Mock stopped (${stopped}) but termination was not confirmed.`,
          usage: null,
        });
      };
      const onAbort = () => finish('CANCELLED');
      const timer = setTimeout(() => finish('TIMEOUT'), options.timeoutMs);
      if (options.signal?.aborted) onAbort();
      else options.signal?.addEventListener('abort', onAbort, { once: true });
    });
  }
}
