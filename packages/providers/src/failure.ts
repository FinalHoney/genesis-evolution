import { z } from 'zod';

export const FAILURE_CLASSES = [
  'UNAVAILABLE',
  'AUTH_REQUIRED',
  'QUOTA_EXHAUSTED',
  'RATE_LIMITED',
  'TIMEOUT',
  'CANCELLED',
  'INVALID_OUTPUT',
  'PROVIDER_ERROR',
  'RESTRICTION_UNENFORCEABLE',
  'RESTRICTION_VIOLATION',
  'OUTCOME_UNKNOWN',
] as const;

export const FailureClassSchema = z.enum(FAILURE_CLASSES);
export type FailureClass = z.infer<typeof FailureClassSchema>;

/**
 * What the kernel may do after a failure.
 * - retry: the outcome is known and another bounded attempt is allowed.
 * - pause: pause the experiment; never retry automatically.
 * - block: the outcome is unknown; no further invocation until a human reconciles it.
 * - stop:  the invocation was cancelled on request.
 */
export type FailureDisposition = 'retry' | 'pause' | 'block' | 'stop';

export const FAILURE_DISPOSITION: Readonly<Record<FailureClass, FailureDisposition>> = {
  TIMEOUT: 'retry',
  PROVIDER_ERROR: 'retry',
  INVALID_OUTPUT: 'retry',
  UNAVAILABLE: 'pause',
  AUTH_REQUIRED: 'pause',
  QUOTA_EXHAUSTED: 'pause',
  RATE_LIMITED: 'pause',
  RESTRICTION_UNENFORCEABLE: 'pause',
  RESTRICTION_VIOLATION: 'pause',
  OUTCOME_UNKNOWN: 'block',
  CANCELLED: 'stop',
};
