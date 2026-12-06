export class InvalidArtifactPathError extends Error {
  constructor(path: string, reason: string) {
    super(`Invalid artifact path ${JSON.stringify(path)}: ${reason}`);
    this.name = 'InvalidArtifactPathError';
  }
}

const MAX_PATH_LENGTH = 255;
const FORBIDDEN_CHARACTERS = /[<>:"|?*\\]/;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const WINDOWS_DEVICE_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/**
 * Artifact paths come from agent output, so they are untrusted. A path is
 * accepted only if it is a plain relative path with `/` separators that means
 * the same thing on Windows, macOS and Linux and cannot leave its directory.
 */
export function assertSafeArtifactPath(path: string): void {
  const reject = (reason: string): never => {
    throw new InvalidArtifactPathError(path, reason);
  };
  if (path === '') reject('empty');
  if (path.length > MAX_PATH_LENGTH) reject(`longer than ${MAX_PATH_LENGTH} characters`);
  if (CONTROL_CHARACTERS.test(path)) reject('contains a control character');
  if (FORBIDDEN_CHARACTERS.test(path)) reject('contains a character that is not portable');
  if (path.startsWith('/')) reject('absolute');

  for (const segment of path.split('/')) {
    if (segment === '') reject('contains an empty segment');
    if (segment === '.' || segment === '..') reject('contains a relative segment');
    if (/[. ]$/.test(segment)) reject('a segment ends with a dot or a space');
    if (WINDOWS_DEVICE_NAMES.test(segment)) reject('a segment is a reserved device name');
  }
}

/** Rejects unsafe paths and paths that would collide on a case-insensitive filesystem. */
export function assertSafeArtifactPaths(paths: readonly string[]): void {
  const seen = new Map<string, string>();
  for (const path of paths) {
    assertSafeArtifactPath(path);
    const key = path.toLowerCase();
    const earlier = seen.get(key);
    if (earlier !== undefined) {
      throw new InvalidArtifactPathError(path, `collides with ${JSON.stringify(earlier)}`);
    }
    seen.set(key, path);
  }
}
