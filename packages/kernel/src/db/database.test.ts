import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sha256Hex } from '../hash.ts';
import { initializeDatabase, MIGRATIONS_FOLDER, openDatabase, type DatabaseHandle } from './database.ts';
import { DatabaseRefusedError, type DatabaseRefusal } from './policy.ts';
import { experiments, generations, genesisInstance, stateTransitions } from './schema.ts';
import {
  createEmptyDatabase,
  createTestDatabase,
  dropTestDatabase,
  TEST_DATABASE_PREFIX,
  testServerUrl,
  type TestDatabase,
} from './testing.ts';

const serverUrl = testServerUrl();
const journal = JSON.parse(readFileSync(join(MIGRATIONS_FOLDER, 'meta', '_journal.json'), 'utf8')) as {
  entries: { tag: string }[];
};

async function refusalOf(action: Promise<unknown>): Promise<DatabaseRefusal | 'no refusal'> {
  try {
    await action;
  } catch (error) {
    if (error instanceof DatabaseRefusedError) {
      return error.reason;
    }
    throw error;
  }
  return 'no refusal';
}

function randomTestName(): string {
  return `${TEST_DATABASE_PREFIX}${sha256Hex(String(Math.random())).slice(0, 16)}`;
}

async function withRaw<T>(url: string, use: (sql: postgres.Sql) => Promise<T>): Promise<T> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    return await use(sql);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

describe.skipIf(serverUrl === null)('PostgreSQL integration (independently created test databases)', () => {
  const server = serverUrl as string;
  const created: TestDatabase[] = [];
  const unmanaged: string[] = [];
  let primary: TestDatabase;

  beforeAll(async () => {
    primary = await createTestDatabase(server);
    created.push(primary);
  });

  afterAll(async () => {
    for (const database of created) {
      await database.drop();
    }
    // Databases stamped with another role on purpose: the harness rightly refuses to drop them.
    await withRaw(server, async (sql) => {
      for (const name of unmanaged) {
        await sql.unsafe(`drop database if exists "${name}" with (force)`);
      }
    });
  });

  describe('migrations', () => {
    it('applies every versioned migration and stamps the database test', async () => {
      expect(primary.name.startsWith(TEST_DATABASE_PREFIX)).toBe(true);
      expect(primary.stamp.role).toBe('test');

      await withRaw(primary.url, async (sql) => {
        const applied = await sql`select hash from drizzle.__drizzle_migrations order by id`;
        expect(applied).toHaveLength(journal.entries.length);

        const tables = await sql<{ tablename: string }[]>`
          select tablename from pg_catalog.pg_tables where schemaname = 'public' order by tablename`;
        expect(tables.map((row) => row.tablename)).toEqual([
          'experiments',
          'generations',
          'genesis_instance',
          'state_transitions',
        ]);

        const triggers = await sql<{ tgname: string }[]>`
          select tgname from pg_catalog.pg_trigger where not tgisinternal order by tgname`;
        expect(triggers.map((row) => row.tgname)).toEqual([
          'experiments_immutable_history',
          'experiments_no_delete',
          'experiments_no_truncate',
          'generations_immutable_history',
          'generations_no_delete',
          'generations_no_truncate',
          'genesis_instance_immutable',
          'genesis_instance_no_truncate',
          'state_transitions_append_only',
          'state_transitions_no_truncate',
        ]);
      });
    });

    it('is idempotent: initializing again applies nothing and keeps the stamp', async () => {
      const again = await initializeDatabase({ role: 'test', databaseUrl: primary.url });
      expect(again).toEqual({ stamp: primary.stamp, stamped: false });
      await withRaw(primary.url, async (sql) => {
        const applied = await sql`select id from drizzle.__drizzle_migrations`;
        expect(applied).toHaveLength(journal.entries.length);
      });
    });
  });

  describe('persistence round trip', () => {
    it('reads back exactly what was written, through a separate connection', async () => {
      const config = { domain: 'test-domain', budget: { invocations: 6 }, notes: ['ünïcödé', 'line\nbreak'] };
      const inputs = { brief: 'seed generation', parents: [] };
      const sourceId = '0a7b3c1d-2e4f-4a6b-8c9d-0e1f2a3b4c5d';

      const writer = await primary.open();
      let experimentId: string;
      let generationId: string;
      try {
        const [experiment] = await writer.db
          .insert(experiments)
          .values({ domain: 'test-domain', config, policyHash: sha256Hex('policy') })
          .returning();
        experimentId = experiment!.id;
        const [generation] = await writer.db
          .insert(generations)
          .values({ experimentId, index: 0, inputs, inputsHash: sha256Hex(JSON.stringify(inputs)), inputSourceIds: [sourceId] })
          .returning();
        generationId = generation!.id;
        await writer.db.insert(stateTransitions).values([
          { generationId, fromState: null, toState: 'QUEUED', reason: 'created', actor: 'test' },
          { generationId, fromState: 'QUEUED', toState: 'PLANNING', reason: 'claimed', actor: 'test', fencingToken: 1 },
        ]);
        await writer.db
          .update(experiments)
          .set({ status: 'PAUSED', pauseReason: 'operator request' })
          .where(eq(experiments.id, experimentId));
      } finally {
        await writer.close();
      }

      const reader = await primary.open();
      try {
        const [experiment] = await reader.db.select().from(experiments).where(eq(experiments.id, experimentId));
        expect(experiment).toMatchObject({
          domain: 'test-domain',
          config,
          policyHash: sha256Hex('policy'),
          status: 'PAUSED',
          pauseReason: 'operator request',
        });
        expect(experiment!.createdAt).toBeInstanceOf(Date);

        const [generation] = await reader.db.select().from(generations).where(eq(generations.id, generationId));
        expect(generation).toMatchObject({ experimentId, index: 0, state: 'QUEUED', inputs, inputSourceIds: [sourceId] });
        expect(generation!.inputsHash).toBe(sha256Hex(JSON.stringify(inputs)));

        const transitions = await reader.db
          .select()
          .from(stateTransitions)
          .where(eq(stateTransitions.generationId, generationId))
          .orderBy(asc(stateTransitions.id));
        expect(transitions.map((row) => [row.fromState, row.toState, row.fencingToken])).toEqual([
          [null, 'QUEUED', null],
          ['QUEUED', 'PLANNING', 1],
        ]);

        const stamp = await reader.db.select().from(genesisInstance);
        expect(stamp).toEqual([
          expect.objectContaining({ singleton: true, instanceId: primary.stamp.instanceId, role: 'test' }),
        ]);
      } finally {
        await reader.close();
      }
    });

    it('enforces the schema constraints in the database', async () => {
      await withRaw(primary.url, async (sql) => {
        const policy = sha256Hex('constraints');
        await expect(sql`insert into experiments (domain, config, policy_hash, status)
          values ('d', '{}', ${policy}, 'RUNNING')`).rejects.toMatchObject({ code: '23514' });
        await expect(sql`insert into experiments (domain, config, policy_hash)
          values ('d', '{}', 'not-a-hash')`).rejects.toMatchObject({ code: '23514' });

        const [experiment] = await sql<{ id: string }[]>`
          insert into experiments (domain, config, policy_hash) values ('d', '{}', ${policy}) returning id`;
        const id = experiment!.id;
        await sql`insert into generations (experiment_id, index, inputs, inputs_hash) values (${id}, 0, '{}', ${policy})`;
        await expect(sql`insert into generations (experiment_id, index, inputs, inputs_hash)
          values (${id}, 0, '{}', ${policy})`).rejects.toMatchObject({ code: '23505' });
        await expect(sql`insert into generations (experiment_id, index, inputs, inputs_hash)
          values (${id}, -1, '{}', ${policy})`).rejects.toMatchObject({ code: '23514' });
        await expect(sql`insert into generations (experiment_id, index, inputs, inputs_hash)
          values (gen_random_uuid(), 1, '{}', ${policy})`).rejects.toMatchObject({ code: '23503' });
      });
    });

    it('rejects changes to state transitions and to the environment stamp', async () => {
      await withRaw(primary.url, async (sql) => {
        const [row] = await sql<{ id: string }[]>`select id from state_transitions limit 1`;
        expect(row).toBeDefined();
        const rejected = { code: '23001' };
        await expect(sql`update state_transitions set reason = 'rewritten' where id = ${row!.id}`).rejects.toMatchObject(rejected);
        await expect(sql`delete from state_transitions where id = ${row!.id}`).rejects.toMatchObject(rejected);
        await expect(sql`truncate state_transitions`).rejects.toMatchObject(rejected);
        await expect(sql`update genesis_instance set role = 'development'`).rejects.toMatchObject(rejected);
        await expect(sql`delete from genesis_instance`).rejects.toMatchObject(rejected);
        await expect(sql`truncate genesis_instance`).rejects.toMatchObject(rejected);
        await expect(sql`insert into genesis_instance (instance_id, role) values (gen_random_uuid(), 'development')`)
          .rejects.toMatchObject({ code: '23505' });

        const [stamp] = await sql<{ role: string }[]>`select role from genesis_instance`;
        expect(stamp!.role).toBe('test');
      });
    });
  });

  describe('environment-role isolation', () => {
    it('refuses to open the test database under another role or instance id', async () => {
      const target = { databaseUrl: primary.url };
      expect(await refusalOf(openDatabase({ ...target, role: 'development' }))).toBe('ROLE_MISMATCH');
      expect(await refusalOf(openDatabase({ ...target, role: 'authoritative', expectedInstanceId: primary.stamp.instanceId })))
        .toBe('ROLE_MISMATCH');
      expect(await refusalOf(openDatabase({ ...target, role: 'test', expectedInstanceId: '0a7b3c1d-2e4f-4a6b-8c9d-0e1f2a3b4c5d' })))
        .toBe('INSTANCE_MISMATCH');
      expect(await refusalOf(initializeDatabase({ ...target, role: 'development' }))).toBe('ROLE_MISMATCH');
    });

    it('refuses an unstamped database, and refuses to migrate one that already holds tables', async () => {
      const name = randomTestName();
      unmanaged.push(name);
      const url = await createEmptyDatabase(server, name);
      expect(await refusalOf(openDatabase({ role: 'test', databaseUrl: url }))).toBe('UNSTAMPED');

      await withRaw(url, (sql) => sql`create table someone_elses_data (id int)`);
      expect(await refusalOf(initializeDatabase({ role: 'test', databaseUrl: url }))).toBe('FOREIGN_DATABASE');
      await withRaw(url, async (sql) => {
        const [drizzleSchema] = await sql<{ present: boolean }[]>`
          select exists (select 1 from pg_catalog.pg_namespace where nspname = 'drizzle') as present`;
        expect(drizzleSchema!.present).toBe(false);
      });
    });

    it('keeps development and test away from an authoritative database, and never drops it', async () => {
      const name = randomTestName();
      unmanaged.push(name);
      const url = await createEmptyDatabase(server, name);
      const instanceId = '6f1c2b0e-7d4a-4c1e-9a55-3b8e2f0d9c11';
      // Simulates a future authoritative instance; initializeDatabase itself refuses to create one.
      await withRaw(url, async (sql) => {
        await migrate(drizzle(sql), { migrationsFolder: MIGRATIONS_FOLDER });
        await sql`insert into genesis_instance (instance_id, role) values (${instanceId}, 'authoritative')`;
      });

      expect(await refusalOf(openDatabase({ role: 'development', databaseUrl: url }))).toBe('ROLE_MISMATCH');
      expect(await refusalOf(openDatabase({ role: 'test', databaseUrl: url }))).toBe('ROLE_MISMATCH');
      expect(await refusalOf(initializeDatabase({ role: 'development', databaseUrl: url }))).toBe('ROLE_MISMATCH');
      expect(await refusalOf(initializeDatabase({ role: 'test', databaseUrl: url }))).toBe('ROLE_MISMATCH');
      expect(await refusalOf(openDatabase({ role: 'authoritative', databaseUrl: url }))).toBe('INSTANCE_ID_REQUIRED');
      expect(await refusalOf(dropTestDatabase(server, name))).toBe('NOT_A_TEST_DATABASE');

      const handle: DatabaseHandle = await openDatabase({ role: 'authoritative', databaseUrl: url, expectedInstanceId: instanceId });
      expect(handle.stamp).toEqual({ instanceId, role: 'authoritative' });
      await handle.close();
    });

    it('refuses to create an authoritative database', async () => {
      const name = randomTestName();
      unmanaged.push(name);
      const url = await createEmptyDatabase(server, name);
      expect(await refusalOf(initializeDatabase({ role: 'authoritative', databaseUrl: url }))).toBe('AUTHORITATIVE_NOT_DESIGNATED');
      await withRaw(url, async (sql) => {
        const [tables] = await sql<{ count: number }[]>`
          select count(*)::int as count from pg_catalog.pg_tables where schemaname = 'public'`;
        expect(tables!.count).toBe(0);
      });
    });

    it('gives each test database its own identity and data', async () => {
      const second = await createTestDatabase(server);
      created.push(second);
      expect(second.name).not.toBe(primary.name);
      expect(second.stamp.instanceId).not.toBe(primary.stamp.instanceId);

      const handle = await second.open();
      try {
        expect(await handle.db.select().from(experiments)).toEqual([]);
      } finally {
        await handle.close();
      }
      expect(await refusalOf(openDatabase({ role: 'test', databaseUrl: second.url, expectedInstanceId: primary.stamp.instanceId })))
        .toBe('INSTANCE_MISMATCH');
    });

    it('drops only what it created', async () => {
      const temporary = await createTestDatabase(server);
      await temporary.drop();
      await withRaw(server, async (sql) => {
        const [found] = await sql<{ present: boolean }[]>`
          select exists (select 1 from pg_catalog.pg_database where datname = ${temporary.name}) as present`;
        expect(found!.present).toBe(false);
      });
      expect(await refusalOf(dropTestDatabase(server, 'postgres'))).toBe('NOT_A_TEST_DATABASE');
      expect(await refusalOf(dropTestDatabase(server, 'genesis_evolution_dev'))).toBe('NOT_A_TEST_DATABASE');
    });

    it('refuses to drop a harness-named database whose instance id differs, or which is unstamped', async () => {
      const other = await createTestDatabase(server);
      created.push(other);
      expect(await refusalOf(dropTestDatabase(server, other.name, primary.stamp.instanceId))).toBe('INSTANCE_MISMATCH');

      const name = randomTestName();
      unmanaged.push(name);
      await createEmptyDatabase(server, name);
      expect(await refusalOf(dropTestDatabase(server, name))).toBe('NOT_A_TEST_DATABASE');
      await withRaw(server, async (sql) => {
        const present = await sql`select datname from pg_catalog.pg_database where datname in (${other.name}, ${name})`;
        expect(present).toHaveLength(2);
      });
    });
  });

  describe('connection normalization (audit corrections)', () => {
    it('connects to a percent-encoded database name as the policy decoded it', async () => {
      const encoded = new URL(primary.url);
      encoded.pathname = `/${primary.name.replaceAll('_', '%5F')}`;
      const handle = await openDatabase({ role: 'test', databaseUrl: encoded.toString(), expectedInstanceId: primary.stamp.instanceId });
      try {
        expect(handle.stamp).toEqual(primary.stamp);
      } finally {
        await handle.close();
      }
    });

    it('keeps reads and writes in the Genesis schema when the database defaults search_path elsewhere', async () => {
      const isolated = await createTestDatabase(server);
      created.push(isolated);
      await withRaw(isolated.url, async (sql) => {
        await sql`create schema decoy`;
        await sql`create table decoy.experiments (like public.experiments including all)`;
        await sql.unsafe(`alter database "${isolated.name}" set search_path = decoy, public`);
      });

      const handle = await isolated.open();
      try {
        await handle.db.insert(experiments).values({ domain: 'schema-check', config: {}, policyHash: sha256Hex('s') });
        expect(await handle.db.select().from(experiments)).toHaveLength(1);
      } finally {
        await handle.close();
      }
      await withRaw(isolated.url, async (sql) => {
        const [counts] = await sql<{ public: number; decoy: number }[]>`
          select (select count(*)::int from public.experiments) as public,
                 (select count(*)::int from decoy.experiments) as decoy`;
        expect(counts).toEqual({ public: 1, decoy: 0 });
      });
    });

    it('refuses a database in which the Genesis schema does not resolve', async () => {
      const name = randomTestName();
      unmanaged.push(name);
      const url = await createEmptyDatabase(server, name);
      await withRaw(url, (sql) => sql`drop schema public`);
      expect(await refusalOf(openDatabase({ role: 'test', databaseUrl: url }))).toBe('SCHEMA_MISMATCH');
      expect(await refusalOf(initializeDatabase({ role: 'test', databaseUrl: url }))).toBe('SCHEMA_MISMATCH');
    });
  });

  describe('initialization safety (audit corrections)', () => {
    it.each([
      ['a table in another schema', 'create schema app; create table app.data (id int)'],
      ['an empty schema', 'create schema reserved'],
      ['a function in public', 'create function public.f() returns int language sql as $$ select 1 $$'],
      ['a type in public', "create type public.mood as enum ('ok')"],
      ['an extension', 'create extension pgcrypto'],
      ['a view in public', 'create view public.v as select 1 as x'],
    ])('refuses an unstamped database holding %s, and migrates nothing', async (_label, setup) => {
      const name = randomTestName();
      unmanaged.push(name);
      const url = await createEmptyDatabase(server, name);
      await withRaw(url, async (sql) => {
        await sql.unsafe(setup).simple();
      });
      expect(await refusalOf(initializeDatabase({ role: 'test', databaseUrl: url }))).toBe('FOREIGN_DATABASE');
      await withRaw(url, async (sql) => {
        const [state] = await sql<{ drizzle: boolean; stamp: boolean }[]>`
          select exists (select 1 from pg_catalog.pg_namespace where nspname = 'drizzle') as drizzle,
                 to_regclass('public.genesis_instance') is not null as stamp`;
        expect(state).toEqual({ drizzle: false, stamp: false });
      });
    });

    it('serializes competing initializations: one stamp, one migration history, no refusals', async () => {
      const name = randomTestName();
      unmanaged.push(name);
      const url = await createEmptyDatabase(server, name);
      const results = await Promise.all(Array.from({ length: 5 }, () => initializeDatabase({ role: 'test', databaseUrl: url })));

      expect(results.filter((result) => result.stamped)).toHaveLength(1);
      expect(new Set(results.map((result) => result.stamp.instanceId)).size).toBe(1);
      await withRaw(url, async (sql) => {
        expect(await sql`select id from drizzle.__drizzle_migrations`).toHaveLength(journal.entries.length);
        expect(await sql`select role from public.genesis_instance`).toEqual([{ role: 'test' }]);
      });
    });

    it('lets exactly one role win when development and test initialize the same database at once', async () => {
      const name = randomTestName();
      unmanaged.push(name);
      const url = await createEmptyDatabase(server, name);
      const outcomes = await Promise.all(
        (['development', 'test', 'development', 'test'] as const).map((role) =>
          initializeDatabase({ role, databaseUrl: url }).then(
            (result) => result.stamp.role,
            (error: unknown) => (error instanceof DatabaseRefusedError ? error.reason : 'unexpected'),
          ),
        ),
      );
      const winner = outcomes.find((outcome) => outcome === 'development' || outcome === 'test');
      expect(winner).toBeDefined();
      expect(outcomes.filter((outcome) => outcome === winner)).toHaveLength(2);
      expect(outcomes.filter((outcome) => outcome === 'ROLE_MISMATCH')).toHaveLength(2);
    });
  });

  describe('historical record integrity (migration 0002)', () => {
    async function seed(sql: postgres.Sql): Promise<{ experimentId: string; generationId: string }> {
      const hash = sha256Hex(String(Math.random()));
      const [experiment] = await sql<{ id: string }[]>`
        insert into experiments (domain, config, policy_hash) values ('history', '{"a":1}', ${hash}) returning id`;
      const [generation] = await sql<{ id: string }[]>`
        insert into generations (experiment_id, index, inputs, inputs_hash, input_source_ids)
        values (${experiment!.id}, 0, '{"brief":"x"}', ${hash}, '["0a7b3c1d-2e4f-4a6b-8c9d-0e1f2a3b4c5d"]')
        returning id`;
      return { experimentId: experiment!.id, generationId: generation!.id };
    }

    it('allows only experiment status and pause reason to change', async () => {
      await withRaw(primary.url, async (sql) => {
        const { experimentId: id } = await seed(sql);
        await sql`update experiments set status = 'PAUSED', pause_reason = 'operator' where id = ${id}`;
        await sql`update experiments set status = 'ACTIVE', pause_reason = null where id = ${id}`;

        const rejected = { code: '23001' };
        await expect(sql`update experiments set config = '{"a":2}' where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update experiments set domain = 'other' where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update experiments set policy_hash = ${sha256Hex('x')} where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update experiments set created_at = now() - interval '1 day' where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update experiments set id = gen_random_uuid() where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update experiments set status = 'FAILED', config = '{}' where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`delete from experiments where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`truncate experiments cascade`).rejects.toMatchObject(rejected);

        const [row] = await sql`select status, config, domain from experiments where id = ${id}`;
        expect(row).toEqual({ status: 'ACTIVE', config: { a: 1 }, domain: 'history' });
      });
    });

    it('freezes generation inputs, hashes and source references; only the state changes', async () => {
      await withRaw(primary.url, async (sql) => {
        const { generationId: id } = await seed(sql);
        await sql`update generations set state = 'PLANNING' where id = ${id}`;

        const rejected = { code: '23001' };
        await expect(sql`update generations set inputs = '{"brief":"rewritten"}' where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update generations set inputs_hash = ${sha256Hex('y')} where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update generations set input_source_ids = '[]' where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update generations set index = 7 where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update generations set experiment_id = gen_random_uuid() where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update generations set created_at = now() where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`update generations set state = 'GENERATING', inputs = '{}' where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`delete from generations where id = ${id}`).rejects.toMatchObject(rejected);
        await expect(sql`truncate generations cascade`).rejects.toMatchObject(rejected);

        const [row] = await sql`select state, inputs, input_source_ids from generations where id = ${id}`;
        expect(row).toEqual({ state: 'PLANNING', inputs: { brief: 'x' }, input_source_ids: ['0a7b3c1d-2e4f-4a6b-8c9d-0e1f2a3b4c5d'] });
      });
    });

    it('also guards updates made through Drizzle', async () => {
      const handle = await primary.open();
      try {
        const [experiment] = await handle.db
          .insert(experiments)
          .values({ domain: 'orm', config: { v: 1 }, policyHash: sha256Hex('orm') })
          .returning();
        await expect(
          handle.db.update(experiments).set({ config: { v: 2 } }).where(eq(experiments.id, experiment!.id)),
        ).rejects.toThrow();
      } finally {
        await handle.close();
      }
    });
  });
});
