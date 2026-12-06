import { constants } from 'node:fs';
import { access, readFile, stat } from 'node:fs/promises';
import type { FsProbe } from './types.ts';

export const nodeFsProbe: FsProbe = {
  async isFile(path) {
    try {
      return (await stat(path)).isFile();
    } catch {
      return false;
    }
  },
  async isExecutable(path) {
    try {
      await access(path, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  },
  readText(path) {
    return readFile(path, 'utf8');
  },
};

/** True while a process with this id exists, including one we may not signal. */
export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
