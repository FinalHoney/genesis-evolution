import { win32 as path } from 'node:path';
import { getEnvInsensitive } from '../env.ts';
import type { EnvMap, ExecutableLocator, ExecutableResolution, FsProbe } from '../types.ts';

const DEFAULT_PATHEXT = '.COM;.EXE;.BAT;.CMD';
const NATIVE_EXTENSIONS = new Set(['.exe', '.com']);
const BATCH_EXTENSIONS = new Set(['.cmd', '.bat']);
const NODE_SCRIPT_EXTENSIONS = new Set(['.js', '.cjs', '.mjs']);

/**
 * npm writes launchers of the form `"<node>" "%dp0%\path\to\cli.js" %*`
 * (older versions use `%~dp0`). This extracts the path relative to the launcher.
 */
export function parseNpmCmdShim(text: string): string | null {
  const match = /"%(?:~dp0|dp0%)\\([^"\r\n]+)"\s+%\*/.exec(text);
  return match?.[1] ?? null;
}

export interface Win32LocatorOptions {
  readonly fs: FsProbe;
  /** Node binary used to run npm launchers. */
  readonly nodeExecutable: string;
}

export function createWin32Locator(options: Win32LocatorOptions): ExecutableLocator {
  const { fs, nodeExecutable } = options;

  async function classify(requested: string, foundAt: string): Promise<ExecutableResolution> {
    const extension = path.extname(foundAt).toLowerCase();
    if (NATIVE_EXTENSIONS.has(extension)) {
      return {
        found: true,
        executable: { requested, command: foundAt, prefixArgs: [], foundAt, kind: 'native' },
      };
    }
    if (!BATCH_EXTENSIONS.has(extension)) {
      return {
        found: false,
        reason: 'unsupported_launcher',
        detail: `${foundAt} has an extension that cannot be started without a shell.`,
      };
    }

    // Batch files cannot be started without a shell. The only supported case
    // is an npm launcher, which is replaced by the program it points at.
    const relative = parseNpmCmdShim(await fs.readText(foundAt));
    if (relative === null) {
      return {
        found: false,
        reason: 'unsupported_launcher',
        detail: `${foundAt} is a batch file that is not a recognised npm launcher.`,
      };
    }
    const target = path.resolve(path.dirname(foundAt), relative);
    if (!(await fs.isFile(target))) {
      return {
        found: false,
        reason: 'unsupported_launcher',
        detail: `${foundAt} points at ${target}, which does not exist.`,
      };
    }
    const targetExtension = path.extname(target).toLowerCase();
    if (NODE_SCRIPT_EXTENSIONS.has(targetExtension)) {
      return {
        found: true,
        executable: {
          requested,
          command: nodeExecutable,
          prefixArgs: [target],
          foundAt,
          kind: 'node-shim',
        },
      };
    }
    if (NATIVE_EXTENSIONS.has(targetExtension)) {
      return {
        found: true,
        executable: { requested, command: target, prefixArgs: [], foundAt, kind: 'native' },
      };
    }
    return {
      found: false,
      reason: 'unsupported_launcher',
      detail: `${foundAt} points at ${target}, which is neither a Node script nor a native program.`,
    };
  }

  async function firstExisting(base: string, extensions: readonly string[]): Promise<string | null> {
    const hasKnownExtension = extensions.includes(path.extname(base).toLowerCase());
    const candidates = hasKnownExtension ? [base] : extensions.map((extension) => base + extension);
    for (const candidate of candidates) {
      if (await fs.isFile(candidate)) return candidate;
    }
    return null;
  }

  return {
    async resolve(name: string, env: EnvMap): Promise<ExecutableResolution> {
      if (name.trim() === '' || name.includes('\0')) {
        return { found: false, reason: 'invalid_name', detail: 'Empty or malformed program name.' };
      }
      const extensions = (getEnvInsensitive(env, 'PATHEXT') ?? DEFAULT_PATHEXT)
        .split(';')
        .map((extension) => extension.trim().toLowerCase())
        .filter((extension) => extension.startsWith('.'));

      if (/[\\/]/.test(name)) {
        // An explicit path must be absolute: the current directory is never searched.
        if (!path.isAbsolute(name)) {
          return {
            found: false,
            reason: 'invalid_name',
            detail: `Relative path ${name} is not accepted; use a bare name or an absolute path.`,
          };
        }
        const found = await firstExisting(name, extensions);
        return found === null
          ? { found: false, reason: 'not_found', detail: `${name} does not exist.` }
          : classify(name, found);
      }

      const directories = (getEnvInsensitive(env, 'PATH') ?? '')
        .split(';')
        .map((directory) => directory.trim().replace(/^"(.*)"$/, '$1'))
        .filter((directory) => directory !== '' && path.isAbsolute(directory));

      for (const directory of directories) {
        const found = await firstExisting(path.join(directory, name), extensions);
        // The first match decides, as it would in a shell, even when it is unusable.
        if (found !== null) return classify(name, found);
      }
      return { found: false, reason: 'not_found', detail: `${name} was not found on PATH.` };
    },
  };
}
