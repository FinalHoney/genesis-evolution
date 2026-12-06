import { z } from 'zod';

/** What a provider agent must be prevented from doing. */
export const RESTRICTIONS = [
  'no_shell_execution',
  'no_file_writes',
  'no_network_access',
  'no_external_tool_servers',
] as const;

export const RestrictionSchema = z.enum(RESTRICTIONS);
export type Restriction = z.infer<typeof RestrictionSchema>;

/**
 * The profile a task requires. In this phase agents are structured-output
 * only, so a profile that omits any restriction is rejected. Weakening it is a
 * permission change and needs founder authorization.
 */
export const RestrictionProfileSchema = z.object({
  required: z
    .array(RestrictionSchema)
    .refine((required) => RESTRICTIONS.every((restriction) => required.includes(restriction)), {
      message: 'A task must require every structured-output-only restriction.',
    }),
});
export type RestrictionProfile = z.infer<typeof RestrictionProfileSchema>;

export const STRUCTURED_OUTPUT_ONLY: RestrictionProfile = { required: [...RESTRICTIONS] };

export interface RestrictionControl {
  readonly restriction: Restriction;
  readonly enforced: boolean;
  /** The documented provider control used, or why none is available. */
  readonly control: string;
}

export interface RestrictionVerification {
  readonly controls: readonly RestrictionControl[];
}

/** Required restrictions the provider did not positively confirm. Absence counts as unenforced. */
export function unenforcedRestrictions(
  profile: RestrictionProfile,
  verification: RestrictionVerification,
): Restriction[] {
  return profile.required.filter(
    (restriction) =>
      !verification.controls.some((control) => control.restriction === restriction && control.enforced),
  );
}
