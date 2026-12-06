import type { FailureClass } from '../failure.ts';
import type { SubprocessResult } from './runner.ts';

/**
 * Failure class implied by how a subprocess ended, or null when it exited by
 * itself and the adapter must judge its exit code and output.
 *
 * A run that was stopped is only TIMEOUT or CANCELLED when the process tree
 * was confirmed gone. Otherwise the provider may still be working, so the
 * outcome is unknown and must not be retried automatically.
 */
export function classifySubprocessEnd(result: SubprocessResult): FailureClass | null {
  switch (result.status) {
    case 'exited':
      return null;
    case 'spawn_failed':
      return 'UNAVAILABLE';
    case 'timed_out':
      return result.termination?.confirmed === true ? 'TIMEOUT' : 'OUTCOME_UNKNOWN';
    case 'cancelled':
      return result.termination?.confirmed === true ? 'CANCELLED' : 'OUTCOME_UNKNOWN';
  }
}
