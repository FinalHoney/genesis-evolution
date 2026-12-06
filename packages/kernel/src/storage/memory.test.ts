import { describe, expect, it } from 'vitest';
import { ArtifactIntegrityError } from './contract.ts';
import { InMemoryArtifactStore } from './memory.ts';

const encoder = new TextEncoder();

async function keys(store: InMemoryArtifactStore): Promise<string[]> {
  const found: string[] = [];
  for await (const key of store.list()) found.push(key);
  return found;
}

describe('storage contract (in-memory reference implementation)', () => {
  it('addresses content by its SHA-256 and stores identical content once', async () => {
    const store = new InMemoryArtifactStore();

    const first = await store.put(encoder.encode('abc'));
    const second = await store.put(encoder.encode('abc'));

    // Published SHA-256 test vector for "abc", so the hash is checked independently of our helper.
    expect(first).toEqual({
      sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      sizeBytes: 3,
      storageKey: first.storageKey,
    });
    expect(second).toEqual(first);
    expect(await keys(store)).toEqual([first.storageKey]);
    expect(new TextDecoder().decode(await store.get(first))).toBe('abc');
  });

  it('refuses to return content that no longer matches its recorded hash', async () => {
    const store = new InMemoryArtifactStore();
    const stored = await store.put(encoder.encode('original'));
    store.tamper(stored.storageKey, encoder.encode('changed'));

    await expect(store.get(stored)).rejects.toMatchObject({
      name: 'ArtifactIntegrityError',
      finding: 'CORRUPT',
    });
  });

  it('reports a missing artifact instead of returning nothing', async () => {
    const store = new InMemoryArtifactStore();
    const stored = await store.put(encoder.encode('original'));
    await store.remove(stored.storageKey);

    await expect(store.get(stored)).rejects.toBeInstanceOf(ArtifactIntegrityError);
    await expect(store.get(stored)).rejects.toMatchObject({ finding: 'MISSING' });
  });
});
