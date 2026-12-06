import { spawn } from 'node:child_process';
import { pickEnv } from '../env.ts';
import { nodeFsProbe, sleep } from '../node-io.ts';
import type { Platform } from '../types.ts';
import { createPosixLocator } from './locator.ts';
import { createPosixTerminator } from './terminator.ts';

/** Variables a POSIX program needs in order to start and find its own files. */
export const POSIX_BASE_ENV_KEYS = [
  'PATH',
  'HOME',
  'TMPDIR',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'USER',
  'LOGNAME',
  'SHELL',
  'TZ',
] as const;

export function createPosixPlatform(): Platform {
  return {
    id: 'posix',
    locator: createPosixLocator({ fs: nodeFsProbe }),
    spawner: {
      spawn(request) {
        return spawn(request.command, [...request.args], {
          cwd: request.cwd,
          env: { ...request.env },
          shell: false,
          // Makes the child a process-group leader so the whole group can be signalled.
          detached: true,
          stdio: 'pipe',
        });
      },
    },
    terminator: createPosixTerminator({
      kill: (pid, signal) => {
        process.kill(pid, signal);
      },
      sleep,
    }),
    baseEnv(source) {
      return pickEnv(source, POSIX_BASE_ENV_KEYS, false);
    },
  };
}
