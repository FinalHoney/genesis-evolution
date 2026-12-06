import { z } from 'zod';
import { FailureClassSchema, type FailureClass } from './failure.ts';
import {
  RestrictionProfileSchema,
  RestrictionSchema,
  type Restriction,
  type RestrictionProfile,
  type RestrictionVerification,
} from './restrictions.ts';

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

export function isJsonValue(value: unknown): value is JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value) as unknown;
    if (prototype !== Object.prototype && prototype !== null) return false;
    return Object.values(value as Record<string, unknown>).every(isJsonValue);
  }
  return false;
}

/** A bounded unit of agent work. Providers are not raw inference endpoints. */
export const ProviderTaskSchema = z.object({
  /** Stable identifier assigned by the caller; used for correlation, not for deduplication by the provider. */
  taskId: z.string().min(1),
  kind: z.string().min(1),
  instructions: z.string().min(1),
  input: z.custom<JsonValue>(isJsonValue, { message: 'Task input must be plain JSON.' }),
  restrictions: RestrictionProfileSchema,
});
export type ProviderTask = z.infer<typeof ProviderTaskSchema>;

/** Usage as reported by the provider. Fields are absent where the provider does not expose them. */
export interface ProviderUsage {
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly requests?: number;
}

export interface AvailabilityStatus {
  readonly available: boolean;
  readonly version?: string;
  readonly detail: string;
}

export interface AuthStatus {
  readonly authenticated: boolean;
  readonly detail: string;
}

export interface ExecuteOptions {
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
  /** Empty directory created for this invocation only. */
  readonly workdir: string;
}

/** Something the agent did, or tried to do, that the restriction profile forbids. */
export interface ObservedViolation {
  readonly restriction: Restriction;
  readonly detail: string;
}

/** What an adapter returns before the output has been validated. */
export type RawProviderResult =
  | {
      readonly status: 'completed';
      readonly output: unknown;
      readonly usage: ProviderUsage | null;
      /** Restrictions that were actually in force for this run. */
      readonly enforcedRestrictions: readonly Restriction[];
      /** Violations found by inspecting the provider's event stream, where it has one. */
      readonly observedViolations: readonly ObservedViolation[];
    }
  | {
      readonly status: 'failed';
      readonly failureClass: FailureClass;
      readonly message: string;
      readonly usage: ProviderUsage | null;
    };

const usageSchema = z.object({
  inputTokens: z.number().exactOptional(),
  outputTokens: z.number().exactOptional(),
  totalTokens: z.number().exactOptional(),
  requests: z.number().exactOptional(),
}).nullable();

export const RawProviderResultSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('completed'),
    output: z.unknown(),
    enforcedRestrictions: z.array(RestrictionSchema),
    observedViolations: z.array(z.object({ restriction: RestrictionSchema, detail: z.string() })),
    usage: usageSchema,
  }),
  z.object({
    status: z.literal('failed'),
    failureClass: FailureClassSchema,
    message: z.string(),
    usage: usageSchema,
  }),
]);

export interface AgentProvider {
  readonly id: string;
  checkAvailability(signal?: AbortSignal): Promise<AvailabilityStatus>;
  checkAuth(signal?: AbortSignal): Promise<AuthStatus>;
  /** Reports, per restriction, whether this provider can enforce it for a single invocation. */
  verifyRestrictions(profile: RestrictionProfile, signal?: AbortSignal): Promise<RestrictionVerification>;
  /**
   * Runs one task. Must honour `timeoutMs` and `signal`, and must report
   * OUTCOME_UNKNOWN when it cannot establish that the run has stopped.
   */
  execute(task: ProviderTask, options: ExecuteOptions): Promise<RawProviderResult>;
}

export type ProviderOutcome<T> =
  | {
      readonly status: 'succeeded';
      readonly providerId: string;
      readonly output: T;
      readonly usage: ProviderUsage | null;
      readonly enforcedRestrictions: readonly Restriction[];
      readonly durationMs: number;
    }
  | {
      readonly status: 'failed';
      readonly providerId: string;
      readonly failureClass: FailureClass;
      readonly message: string;
      readonly usage: ProviderUsage | null;
      readonly durationMs: number;
    };
