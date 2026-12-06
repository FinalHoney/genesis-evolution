import { posix as path } from 'node:path';
import type { EnvMap, ExecutableLocator, ExecutableResolution, FsProbe } from '../types.ts';

export interface PosixLocatorOptions {
  readonly fs: FsProbe;
}

export function createPosixLocator(options: PosixLocatorOptions): ExecutableLocator {
  const { fs } = options;

  async function usable(candidate: string): Promise<boolean> {
    return (await fs.isFile(candidate)) && (await fs.isExecutable(candidate));
  }

  function native(requested: string, foundAt: string): ExecutableResolution {
    return {
      found: true,
      executable: { requested, command: foundAt, prefixArgs: [], foundAt, kind: 'native' },
    };
  }

  return {
    async resolve(name: string, env: EnvMap): Promise<ExecutableResolution> {
      if (name.trim() === '' || name.includes('\0')) {
        return { found: false, reason: 'invalid_name', detail: 'Empty or malformed program name.' };
      }
      if (name.includes('/')) {
        // An explicit path must be absolute: the current directory is never searched.
        if (!path.isAbsolute(name)) {
          return {
            found: false,
            reason: 'invalid_name',
            detail: `Relative path ${name} is not accepted; use a bare name or an absolute path.`,
          };
        }
        return (await usable(name))
          ? native(name, name)
          : { found: false, reason: 'not_found', detail: `${name} is not an executable file.` };
      }

      // Empty and relative PATH entries would mean the current directory; they are skipped.
      const directories = (env['PATH'] ?? '')
        .split(':')
        .filter((directory) => directory !== '' && path.isAbsolute(directory));
      for (const directory of directories) {
        const candidate = path.join(directory, name);
        if (await usable(candidate)) return native(name, candidate);
      }
      return { found: false, reason: 'not_found', detail: `${name} was not found on PATH.` };
    },
  };
}
