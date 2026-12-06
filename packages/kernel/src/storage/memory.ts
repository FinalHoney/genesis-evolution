import { sha256Hex } from '../hash.ts';
import { ArtifactIntegrityError, type ArtifactStore, type StoredArtifact } from './contract.ts';

/**
 * Reference implementation of the storage contract for unit tests. It is not
 * durable and is never used to hold real experiment artifacts.
 */
export class InMemoryArtifactStore implements ArtifactStore {
  readonly #contents = new Map<string, Uint8Array>();

  async put(content: Uint8Array): Promise<StoredArtifact> {
    const sha256 = sha256Hex(content);
    if (!this.#contents.has(sha256)) this.#contents.set(sha256, Uint8Array.from(content));
    return { sha256, sizeBytes: content.byteLength, storageKey: sha256 };
  }

  async get(artifact: Pick<StoredArtifact, 'storageKey' | 'sha256'>): Promise<Uint8Array> {
    const content = this.#contents.get(artifact.storageKey);
    if (content === undefined) throw new ArtifactIntegrityError('MISSING', artifact.storageKey);
    if (sha256Hex(content) !== artifact.sha256) {
      throw new ArtifactIntegrityError('CORRUPT', artifact.storageKey);
    }
    return Uint8Array.from(content);
  }

  async *list(): AsyncIterable<string> {
    yield* this.#contents.keys();
  }

  async remove(storageKey: string): Promise<void> {
    this.#contents.delete(storageKey);
  }

  /** Test hook: simulates the stored bytes changing behind the store's back. */
  tamper(storageKey: string, content: Uint8Array): void {
    this.#contents.set(storageKey, content);
  }
}
