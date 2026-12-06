import { execFile, spawn } from 'node:child_process';
import { pickEnv } from '../env.ts';
import { isProcessAlive, nodeFsProbe, sleep } from '../node-io.ts';
import type { EnvMap, Platform } from '../types.ts';
import { createWin32Locator } from './locator.ts';
import { createWin32Terminator, type CommandOutcome } from './terminator.ts';

/** Variables a Windows program needs in order to start and find its own files. */
export const WIN32_BASE_ENV_KEYS = [
  'SystemRoot',
  'SystemDrive',
  'windir',
  'ComSpec',
  'PATH',
  'PATHEXT',
  'TEMP',
  'TMP',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'ProgramData',
  'ProgramFiles',
  'ProgramFiles(x86)',
  'CommonProgramFiles',
  'USERNAME',
  'NUMBER_OF_PROCESSORS',
  'PROCESSOR_ARCHITECTURE',
  'OS',
] as const;

function runCommand(file: string, args: readonly string[]): Promise<CommandOutcome> {
  return new Promise((resolve) => {
    execFile(file, [...args], { windowsHide: true, timeout: 15_000 }, (error, stdout, stderr) => {
      const output = `${stdout}${stderr}`;
      if (error === null) {
        resolve({ exitCode: 0, output });
      } else if (typeof error.code === 'number') {
        resolve({ exitCode: error.code, output });
      } else {
        resolve({ exitCode: null, output, error: error.message });
      }
    });
  });
}

export function createWin32Platform(env: EnvMap): Platform {
  return {
    id: 'win32',
    locator: createWin32Locator({ fs: nodeFsProbe, nodeExecutable: process.execPath }),
    spawner: {
      spawn(request) {
        return spawn(request.command, [...request.args], {
          cwd: request.cwd,
          env: { ...request.env },
          shell: false,
          windowsHide: true,
          stdio: 'pipe',
        });
      },
    },
    terminator: createWin32Terminator({ env, runCommand, isAlive: isProcessAlive, sleep }),
    baseEnv(source) {
      return pickEnv(source, WIN32_BASE_ENV_KEYS, true);
    },
  };
}
