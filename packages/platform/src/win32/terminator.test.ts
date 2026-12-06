import { describe, expect, it, vi } from 'vitest';
import { createWin32Terminator, type CommandOutcome } from './terminator.ts';

const ENV = { SystemRoot: 'C:\\Windows' };
const noSleep = () => Promise.resolve();

function terminator(outcome: CommandOutcome, isAlive: (pid: number) => boolean, env = ENV) {
  const runCommand = vi.fn(async () => outcome);
  const subject = createWin32Terminator({
    env,
    runCommand,
    isAlive,
    sleep: noSleep,
    confirmTimeoutMs: 20,
    pollIntervalMs: 1,
  });
  return { subject, runCommand };
}

describe('win32 process-tree terminator', () => {
  it('runs taskkill from the system directory with an argument array and confirms', async () => {
    let checks = 0;
    const { subject, runCommand } = terminator({ exitCode: 0, output: 'SUCCESS' }, () => ++checks < 3);

    const result = await subject.terminate(4321);

    expect(runCommand).toHaveBeenCalledExactlyOnceWith('C:\\Windows\\System32\\taskkill.exe', [
      '/PID',
      '4321',
      '/T',
      '/F',
    ]);
    expect(result.confirmed).toBe(true);
  });

  it('does not confirm when taskkill fails, including when the root process is already gone', async () => {
    const { subject } = terminator({ exitCode: 128, output: 'ERROR: The process "4321" not found.' }, () => false);

    const result = await subject.terminate(4321);

    expect(result.confirmed).toBe(false);
    expect(result.detail).toContain('128');
  });

  it('does not confirm when taskkill reports success but the process is still present', async () => {
    const { subject } = terminator({ exitCode: 0, output: 'SUCCESS' }, () => true);

    expect((await subject.terminate(4321)).confirmed).toBe(false);
  });

  it('does not confirm, and runs nothing, when the system directory is unknown', async () => {
    const { subject, runCommand } = terminator({ exitCode: 0, output: '' }, () => false, {} as typeof ENV);

    expect((await subject.terminate(4321)).confirmed).toBe(false);
    expect(runCommand).not.toHaveBeenCalled();
  });
});
