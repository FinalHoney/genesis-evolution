import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

// Kept local rather than imported from config.ts so drizzle-kit can load this file on its own.
export const STAMP_ROLES = ['development', 'test', 'authoritative'] as const;

export const EXPERIMENT_STATUSES = ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'FAILED'] as const;
export type ExperimentStatus = (typeof EXPERIMENT_STATUSES)[number];

export const GENERATION_STATES = [
  'QUEUED',
  'PLANNING',
  'GENERATING',
  'EVALUATING',
  'AWAITING_FEEDBACK',
  'LEARNING',
  'COMPLETED',
  'PAUSED',
  'FAILED',
  'CANCELLED',
] as const;
export type GenerationState = (typeof GENERATION_STATES)[number];

const inList = (values: readonly string[]) => sql.raw(values.map((value) => `'${value}'`).join(', '));
const SHA256_HEX = sql.raw(`'^[0-9a-f]{64}$'`);

/**
 * Exactly one row, written when the database is created. It records which environment the
 * database belongs to; every connection is refused unless the configured role matches.
 * A migration trigger makes the row immutable.
 */
export const genesisInstance = pgTable(
  'genesis_instance',
  {
    singleton: boolean('singleton').primaryKey().default(true),
    instanceId: uuid('instance_id').notNull().unique(),
    role: text('role', { enum: STAMP_ROLES }).notNull(),
    stampedAt: timestamp('stamped_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('genesis_instance_singleton', sql`${table.singleton}`),
    check('genesis_instance_role', sql`${table.role} in (${inList(STAMP_ROLES)})`),
  ],
);

/** Ledger row: only `status` and `pause_reason` may change; no DELETE or TRUNCATE (migration 0002). */
export const experiments = pgTable(
  'experiments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    domain: text('domain').notNull(),
    config: jsonb('config').notNull(),
    policyHash: text('policy_hash').notNull(),
    status: text('status', { enum: EXPERIMENT_STATUSES }).notNull().default('ACTIVE'),
    pauseReason: text('pause_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('experiments_status', sql`${table.status} in (${inList(EXPERIMENT_STATUSES)})`),
    check('experiments_policy_hash', sql`${table.policyHash} ~ ${SHA256_HEX}`),
    check('experiments_domain_not_empty', sql`length(${table.domain}) > 0`),
  ],
);

/** Ledger row: only `state` may change; inputs, hashes and sources are frozen (migration 0002). */
export const generations = pgTable(
  'generations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    experimentId: uuid('experiment_id')
      .notNull()
      .references(() => experiments.id),
    index: integer('index').notNull(),
    state: text('state', { enum: GENERATION_STATES }).notNull().default('QUEUED'),
    inputs: jsonb('inputs').notNull(),
    inputsHash: text('inputs_hash').notNull(),
    inputSourceIds: jsonb('input_source_ids').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('generations_experiment_index').on(table.experimentId, table.index),
    check('generations_index_non_negative', sql`${table.index} >= 0`),
    check('generations_state', sql`${table.state} in (${inList(GENERATION_STATES)})`),
    check('generations_inputs_hash', sql`${table.inputsHash} ~ ${SHA256_HEX}`),
    check('generations_input_source_ids_array', sql`jsonb_typeof(${table.inputSourceIds}) = 'array'`),
  ],
);

/** Append-only: a migration trigger rejects UPDATE, DELETE and TRUNCATE. */
export const stateTransitions = pgTable(
  'state_transitions',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    generationId: uuid('generation_id')
      .notNull()
      .references(() => generations.id),
    fromState: text('from_state', { enum: GENERATION_STATES }),
    toState: text('to_state', { enum: GENERATION_STATES }).notNull(),
    reason: text('reason').notNull(),
    actor: text('actor').notNull(),
    // The jobs table arrives in M3; its foreign key is added then.
    jobId: uuid('job_id'),
    fencingToken: bigint('fencing_token', { mode: 'number' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'state_transitions_from_state',
      sql`${table.fromState} is null or ${table.fromState} in (${inList(GENERATION_STATES)})`,
    ),
    check('state_transitions_to_state', sql`${table.toState} in (${inList(GENERATION_STATES)})`),
    check('state_transitions_actor_not_empty', sql`length(${table.actor}) > 0`),
  ],
);
