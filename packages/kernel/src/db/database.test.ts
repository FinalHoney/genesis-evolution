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
  });
});
