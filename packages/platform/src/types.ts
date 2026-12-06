import type { ChildProcess } from 'node:child_process';

export type PlatformId = 'win32' | 'posix';

export type EnvMap = Readonly<Record<string, string | undefined>>;

/** A program that can be started with an argument array and no shell. */
export interface ResolvedExecutable {
  /** The name or path that was asked for. */
  readonly requested: string;
  /** The file to hand to spawn. */
  readonly command: string;
  /** Arguments that must come before the caller's own arguments. */
  readonly prefixArgs: readonly string[];
  /** The file that was found on the search path. */
  readonly foundAt: string;
  readonly kind: 'native' | 'node-shim';
}

export type ExecutableResolution =
  | { readonly found: true; readonly executable: ResolvedExecutable }
  | {
      readonly found: false;
      readonly reason: 'not_found' | 'unsupported_launcher' | 'invalid_name';
      readonly detail: string;
    };

/** Read-only filesystem questions the locators need. Injected so the logic is testable on any OS. */
export interface FsProbe {
  isFile(path: string): Promise<boolean>;
  isExecutable(path: string): Promise<boolean>;
  readText(path: string): Promise<string>;
}

export interface ExecutableLocator {
  resolve(name: string, env: EnvMap): Promise<ExecutableResolution>;
}

export interface SpawnRequest {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
  /** The complete environment of the child. Nothing is inherited implicitly. */
  readonly env: Readonly<Record<string, string>>;
}

export interface ProcessSpawner {
  /** Starts the program directly, never through a shell. */
  spawn(request: SpawnRequest): ChildProcess;
}

export interface TerminationResult {
  /**
   * True only when the root process and every descendant the platform can
   * address were observed to be gone. False means the outcome is unknown.
   */
  readonly confirmed: boolean;
  readonly method: string;
  readonly detail: string;
}

export interface ProcessTreeTerminator {
  terminate(pid: number): Promise<TerminationResult>;
}

export interface DurabilityOutcome {
  /** False where the operating system offers no way to force the flush. */
  readonly flushed: boolean;
  readonly detail: string;
}

/**
 * Filesystem durability. Defined in M1 so the storage contract can depend on
 * it; implemented together with the artifact store in M4.
 */
export interface FsDurability {
  flushFile(path: string): Promise<DurabilityOutcome>;
  flushDirectory(path: string): Promise<DurabilityOutcome>;
  /** Replaces `to` with `from` so that readers see either the old or the new file. */
  atomicReplace(from: string, to: string): Promise<void>;
}

export interface Platform {
  readonly id: PlatformId;
  readonly locator: ExecutableLocator;
  readonly spawner: ProcessSpawner;
  readonly terminator: ProcessTreeTerminator;
  /** Copies only the variables a child needs to start; drops everything else. */
  baseEnv(source: EnvMap): Record<string, string>;
}
