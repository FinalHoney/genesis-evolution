import type { JsonValue } from '@genesis-evolution/providers';
import type { z } from 'zod';

/**
 * Contracts a domain implements. The kernel depends only on these and never
 * imports a domain package; domains are registered by id at start-up.
 *
 * These shapes are the M1 definition. They are exercised by a test domain and
 * will be confirmed or revised when the first real domain is built in M7.
 */

export const CANDIDATE_KINDS = ['seed', 'refinement', 'exploratory', 'repair'] as const;
export type CandidateKind = (typeof CANDIDATE_KINDS)[number];

/** A descriptive, non-numeric property of a candidate, used for lineage and learning. */
export interface Trait {
  readonly name: string;
  readonly value: string;
}

export interface ParentSummary {
  readonly candidateId: string;
  readonly hypothesis: string;
  readonly traits: readonly Trait[];
}

/** What the kernel asks a domain to turn into an agent task. */
export interface CandidateBrief {
  readonly kind: CandidateKind;
  readonly generationIndex: number;
  readonly slot: number;
  /** Empty for seed and exploratory candidates. */
  readonly parents: readonly ParentSummary[];
  /** Derived from explicit human feedback. Empty for generation 0. */
  readonly directives: readonly string[];
  /** For a repair: the objective findings to fix. Empty otherwise. */
  readonly repairFindings: readonly string[];
}

export interface GenerationRequest {
  readonly kind: string;
  readonly instructions: string;
  readonly input: JsonValue;
}

/** A file to be stored as an inert artifact. Never executed in this phase. */
export interface ProducedFile {
  /** Relative path with `/` separators; validated by assertSafeArtifactPaths. */
  readonly path: string;
  readonly content: Uint8Array;
  readonly mediaType: string;
}

/** 1. Candidate specification: what an agent is asked for and what it must return. */
export interface CandidateSpecContract<TSpec> {
  /** Agent output is accepted only if it parses with this schema. */
  readonly specSchema: z.ZodType<TSpec>;
  buildRequest(brief: CandidateBrief): GenerationRequest;
  hypothesisOf(spec: TSpec): string;
}

/** 2. Evaluation fixtures: protected inputs that generation agents can neither see changed nor modify. */
export interface EvaluationFixture {
  readonly id: string;
  readonly sha256: string;
  readonly content: Uint8Array;
}

export interface FixtureContract {
  loadFixtures(): Promise<readonly EvaluationFixture[]>;
}

/** 3. Scoring: objective technical measurements only. Human preference is recorded separately as feedback. */
export interface ObjectiveMeasurement {
  readonly metric: string;
  readonly value: number;
  readonly unit: string;
  /** Null when the metric has no pass threshold. */
  readonly passed: boolean | null;
  readonly detail: string;
}

export interface ScoringContract {
  readonly evaluatorVersion: string;
  evaluate(
    files: readonly ProducedFile[],
    fixtures: readonly EvaluationFixture[],
  ): Promise<readonly ObjectiveMeasurement[]>;
}

/** 4. Trait extraction. */
export interface TraitContract<TSpec> {
  extractTraits(spec: TSpec): readonly Trait[];
}

/** 5. Artifact production: turns a validated specification into files. */
export interface ArtifactContract<TSpec> {
  produceFiles(spec: TSpec): readonly ProducedFile[];
}

export interface DomainPlugin<TSpec = unknown> {
  readonly id: string;
  readonly version: string;
  readonly candidate: CandidateSpecContract<TSpec>;
  readonly fixtures: FixtureContract;
  readonly scoring: ScoringContract;
  readonly traits: TraitContract<TSpec>;
  readonly artifacts: ArtifactContract<TSpec>;
}
