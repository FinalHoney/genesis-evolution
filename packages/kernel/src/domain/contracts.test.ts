import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { invokeProvider, MockProvider, STRUCTURED_OUTPUT_ONLY } from '@genesis-evolution/providers';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { sha256Hex } from '../hash.ts';
import { InMemoryArtifactStore } from '../storage/memory.ts';
import { assertSafeArtifactPaths } from './artifact-path.ts';
import type { CandidateBrief, DomainPlugin } from './contracts.ts';
import { DomainRegistry, DomainRegistryError } from './registry.ts';

const NoteSpec = z.object({ hypothesis: z.string(), title: z.string(), body: z.string() });
type NoteSpec = z.infer<typeof NoteSpec>;

const encoder = new TextEncoder();
const FIXTURE = encoder.encode('maximum body length: 40');

/** Smallest possible domain, used only to prove the five contracts fit together. */
const noteDomain: DomainPlugin<NoteSpec> = {
  id: 'test-notes',
  version: '1',
  candidate: {
    specSchema: NoteSpec,
    buildRequest: (brief) => ({
      kind: 'generate_note',
      instructions: `Write a note. Directives: ${brief.directives.join(' | ') || 'none'}`,
      input: { slot: brief.slot, kind: brief.kind },
    }),
    hypothesisOf: (spec) => spec.hypothesis,
  },
  fixtures: {
    loadFixtures: async () => [{ id: 'limits', sha256: sha256Hex(FIXTURE), content: FIXTURE }],
  },
  scoring: {
    evaluatorVersion: '1',
    evaluate: async (files) => [
      {
        metric: 'body_bytes',
        value: files[0]?.content.byteLength ?? 0,
        unit: 'bytes',
        passed: (files[0]?.content.byteLength ?? 0) <= 40,
        detail: 'Body must fit the limit in the fixture.',
      },
    ],
  },
  traits: { extractTraits: (spec) => [{ name: 'title', value: spec.title }] },
  artifacts: {
    produceFiles: (spec) => [
      { path: 'note.txt', content: encoder.encode(spec.body), mediaType: 'text/plain' },
    ],
  },
};

const BRIEF: CandidateBrief = {
  kind: 'seed',
  generationIndex: 0,
  slot: 0,
  parents: [],
  directives: [],
  repairFindings: [],
};

describe('DomainRegistry', () => {
  it('finds a registered domain by id and refuses duplicates, unknown ids and malformed ids', () => {
    const registry = new DomainRegistry();
    registry.register(noteDomain);

    expect(registry.get('test-notes').version).toBe('1');
    expect(registry.ids()).toEqual(['test-notes']);
    expect(() => registry.register(noteDomain)).toThrow(DomainRegistryError);
    expect(() => registry.get('ui-nav')).toThrow(DomainRegistryError);
    expect(() => registry.register({ ...noteDomain, id: 'Not Valid' })).toThrow(DomainRegistryError);
  });
});

describe('domain contracts', () => {
  it('carry one candidate from brief to stored, measured artifact using only the mock provider', async () => {
    const registry = new DomainRegistry();
    registry.register(noteDomain);
    const domain = registry.get('test-notes');
    const provider = new MockProvider({
      script: [{ type: 'succeed', output: { hypothesis: 'Short notes read better.', title: 'Hello', body: 'Hi.' } }],
    });
    const store = new InMemoryArtifactStore();
    const workdir = await mkdtemp(join(tmpdir(), 'genesis-evolution-domain-'));

    try {
      const request = domain.candidate.buildRequest(BRIEF);
      const outcome = await invokeProvider(
        provider,
        { taskId: 'gen0-slot0', ...request, restrictions: STRUCTURED_OUTPUT_ONLY },
        domain.candidate.specSchema,
        { timeoutMs: 1_000, workdir },
      );
      if (outcome.status !== 'succeeded') throw new Error(outcome.message);

      const files = domain.artifacts.produceFiles(outcome.output);
      assertSafeArtifactPaths(files.map((file) => file.path));
      const stored = await Promise.all(files.map((file) => store.put(file.content)));
      const measurements = await domain.scoring.evaluate(files, await domain.fixtures.loadFixtures());

      expect(domain.candidate.hypothesisOf(outcome.output)).toBe('Short notes read better.');
      expect(domain.traits.extractTraits(outcome.output)).toEqual([{ name: 'title', value: 'Hello' }]);
      expect(stored).toEqual([{ sha256: sha256Hex('Hi.'), sizeBytes: 3, storageKey: sha256Hex('Hi.') }]);
      expect(measurements).toMatchObject([{ metric: 'body_bytes', value: 3, passed: true }]);
      expect(provider.executeCount).toBe(1);
    } finally {
      await rm(workdir, { recursive: true, force: true });
    }
  });
});
