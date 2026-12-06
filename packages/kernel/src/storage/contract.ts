export interface StoredArtifact {
  /** Lower-case hexadecimal SHA-256 of the content. */
  readonly sha256: string;
  readonly sizeBytes: number;
  /** Opaque location within the store. Derived from the hash, so identical content shares a key. */
  readonly storageKey: string;
}

export type ArtifactIntegrityFinding = 'MISSING' | 'CORRUPT';

export class ArtifactIntegrityError extends Error {
  readonly finding: ArtifactIntegrityFinding;
  readonly storageKey: string;

  constructor(finding: ArtifactIntegrityFinding, storageKey: string) {
    super(`Artifact ${storageKey} is ${finding}.`);
    this.name = 'ArtifactIntegrityError';
    this.finding = finding;
    this.storageKey = storageKey;
  }
}

/**
 * Where candidate files live. Implementations must make `put` atomic (a reader
 * never sees a partial artifact) and durable before it resolves, so that the
 * ledger row can be written afterwards. The filesystem implementation is M4.
 */
export interface ArtifactStore {
  /** Idempotent: storing the same content again returns the same result and changes nothing. */
  put(content: Uint8Array): Promise<StoredArtifact>;
  /** Re-hashes what is stored and throws ArtifactIntegrityError if it is missing or differs. */
  get(artifact: Pick<StoredArtifact, 'storageKey' | 'sha256'>): Promise<Uint8Array>;
  /** Every key present, for reconciling the store against the ledger. */
  list(): AsyncIterable<string>;
  /** Explicit removal of an orphan. Never called as a side effect of another operation. */
  remove(storageKey: string): Promise<void>;
}
