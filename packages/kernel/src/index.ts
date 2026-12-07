export { ConfigError, ENVIRONMENT_ROLES, loadConfig, type EnvironmentRole, type GenesisEvolutionConfig } from './config.ts';
export {
  assertSafeArtifactPath,
  assertSafeArtifactPaths,
  InvalidArtifactPathError,
} from './domain/artifact-path.ts';
export {
  CANDIDATE_KINDS,
  type ArtifactContract,
  type CandidateBrief,
  type CandidateKind,
  type CandidateSpecContract,
  type DomainPlugin,
  type EvaluationFixture,
  type FixtureContract,
  type GenerationRequest,
  type ObjectiveMeasurement,
  type ParentSummary,
  type ProducedFile,
  type ScoringContract,
  type Trait,
  type TraitContract,
} from './domain/contracts.ts';
export {
  assertDatabaseUrlAllowed,
  assertStampMatches,
  DatabaseRefusedError,
  EXPERIMENT_STATUSES,
  GENERATION_STATES,
  GENESIS_SCHEMA,
  initializeDatabase,
  MIGRATIONS_FOLDER,
  openDatabase,
  parseStampRows,
  schema,
  type ConnectionTarget,
  type DatabaseHandle,
  type DatabaseRefusal,
  type DatabaseTarget,
  type ExperimentStatus,
  type GenerationState,
  type GenesisDatabase,
  type InitializeResult,
  type InstanceStamp,
  type OpenOptions,
  type SslMode,
} from './db/index.ts';
export { DomainRegistry, DomainRegistryError } from './domain/registry.ts';
export { sha256Hex } from './hash.ts';
export {
  ArtifactIntegrityError,
  type ArtifactIntegrityFinding,
  type ArtifactStore,
  type StoredArtifact,
} from './storage/contract.ts';
export { InMemoryArtifactStore } from './storage/memory.ts';
