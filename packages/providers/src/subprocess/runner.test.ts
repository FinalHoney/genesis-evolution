import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPlatform, isProcessAlive, type Platform, type ResolvedExecutable } from '@genesis-evolution/platform';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { classifySubprocessEnd } from './classify.ts';
import { runSubprocess, type SubprocessRequest } from './runner.ts';
import { RealProviderSpawnBlockedError } from './spawn-guard.ts';

// These tests start real processes on the operating system running the suite.
// They exercise that system's Platform implementation and no other.
const platform = createPlatform();

const FAKE_CLI: ResolvedExecutable = {
  requested: 'fake-cli',
  command: process.execPath,
  prefixArgs: [fileURLToPath(new URL('../../test/fixtures/fake-cli.mjs', import.meta.url))],
  foundAt: process.execPath,
  kind: 'node-shim',
};

let cwd: string;
beforeAll(async () => {
  cwd = await realpath(await mkdtemp(join(tmpdir(), 'genesis-evolution-runner-')));
});
afterAll(async () => {
  await rm(cwd, { recursive: true, force: true });
});

function run(args: string[], overrides: Partial<SubprocessRequest> = {}, on: Platform = platform) {
  return runSubprocess(on, {
    executable: FAKE_CLI,
    args,
    cwd,
    env: platform.baseEnv(process.env),
    timeoutMs: 10_000,
    ...overrides,
  });
}

async function waitUntilGone(pid: number, timeoutMs = 5_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (isProcessAlive(pid)) {
    if (Date.now() > deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return true;
}

function forceKill(pid: number | null): void {
  if (pid === null) return;
  try {
    process.kill(pid, 'SIGKILL');
  } catch {
    // Already gone.
  }
}

describe(`runSubprocess (real processes on ${process.platform})`, () => {
  it('passes arguments verbatim, with no shell interpretation', async () => {
    const args = [
      'plain',
      'two words',
      '"quoted"',
      "it's",
      'a&b|c>d<e',
      '%PATH%',
      '$HOME',
      '$(whoami)',
      '`id`',
      'semi;colon',
      '',
      'trailing\\',
      'caret^',
      'star*',
    ];

    const result = await run(['args', ...args]);

    expect(result.status).toBe('exited');
    expect(JSON.parse(result.stdout)).toEqual({ args });
  });

  it('gives the child exactly the environment it was passed', async () => {
    process.env['GENESIS_EVOLUTION_TEST_HOST_SECRET'] = 'must-not-leak';
    try {
      const result = await run(['env'], {
        env: { ...platform.baseEnv(process.env), GENESIS_EVOLUTION_TEST_MARKER: 'passed-explicitly' },
      });
      const childEnv = (JSON.parse(result.stdout) as { env: Record<string, string> }).env;

      expect(childEnv['GENESIS_EVOLUTION_TEST_MARKER']).toBe('passed-explicitly');
      expect(childEnv).not.toHaveProperty('GENESIS_EVOLUTION_TEST_HOST_SECRET');
    } finally {
      delete process.env['GENESIS_EVOLUTION_TEST_HOST_SECRET'];
    }
  });

  it('runs in the requested working directory and delivers standard input', async () => {
    const where = await run(['cwd']);
    const echoed = await run(['stdin'], { stdin: 'structured task input' });

    expect(await realpath((JSON.parse(where.stdout) as { cwd: string }).cwd)).toBe(cwd);
    expect(JSON.parse(echoed.stdout)).toEqual({ stdin: 'structured task input' });
  });

  it('captures output, error output and a non-zero exit code', async () => {
    const result = await run(['exit', '3']);

    expect(result).toMatchObject({
      status: 'exited',
      exitCode: 3,
      stdout: 'some output',
      stderr: 'some error',
      termination: null,
    });
    expect(classifySubprocessEnd(result)).toBeNull();
  });

  it('caps captured output and flags the truncation', async () => {
    const result = await run(['flood', '200000'], { maxOutputBytes: 1_000 });

    expect(result.status).toBe('exited');
    expect(result.stdout).toHaveLength(1_000);
    expect(result.stdoutTruncated).toBe(true);
  });

  it('stops the whole process tree on timeout and confirms it is gone', async () => {
    let pids: { pid: number; childPid: number } | null = null;
    try {
      const result = await run(['hang', 'with-child'], { timeoutMs: 1_500 });
      pids = JSON.parse(result.stdout) as { pid: number; childPid: number };

      expect(result.status).toBe('timed_out');
      expect(result.termination?.confirmed).toBe(true);
      expect(classifySubprocessEnd(result)).toBe('TIMEOUT');
      expect(await waitUntilGone(pids.pid)).toBe(true);
      expect(await waitUntilGone(pids.childPid)).toBe(true);
    } finally {
      forceKill(pids?.pid ?? null);
      forceKill(pids?.childPid ?? null);
    }
  });

  it('stops the process on cancellation', async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 500);

    const result = await run(['hang'], { signal: controller.signal });

    expect(result.status).toBe('cancelled');
    expect(result.termination?.confirmed).toBe(true);
    expect(classifySubprocessEnd(result)).toBe('CANCELLED');
    expect(await waitUntilGone((JSON.parse(result.stdout) as { pid: number }).pid)).toBe(true);
  });

  it('reports an unknown outcome, not a timeout, when termination cannot be confirmed', async () => {
    const unconfirming: Platform = {
      ...platform,
      terminator: {
        async terminate(pid) {
          // Still stop the real process so the test leaves nothing behind.
          const actual = await platform.terminator.terminate(pid);
          return { ...actual, confirmed: false };
        },
      },
    };

    const result = await run(['hang'], { timeoutMs: 1_000 }, unconfirming);

    expect(result.status).toBe('timed_out');
    expect(classifySubprocessEnd(result)).toBe('OUTCOME_UNKNOWN');
  });

  it('starts nothing when the request was already cancelled', async () => {
    const spawn = vi.fn();

    const result = await run(['hang'], { signal: AbortSignal.abort() }, { ...platform, spawner: { spawn } });

    expect(spawn).not.toHaveBeenCalled();
    expect(result.status).toBe('cancelled');
    expect(classifySubprocessEnd(result)).toBe('CANCELLED');
  });

  it('reports a program that cannot be started as unavailable', async () => {
    const missing = join(cwd, 'no-such-program');

    const result = await run([], {
      executable: { requested: 'no-such-program', command: missing, prefixArgs: [], foundAt: missing, kind: 'native' },
    });

    expect(result.status).toBe('spawn_failed');
    expect(classifySubprocessEnd(result)).toBe('UNAVAILABLE');
  });

  it('refuses to start a real provider program during tests, even with the opt-in set', async () => {
    const spawn = vi.fn();
    const copilot = join(cwd, 'copilot');
    process.env['GENESIS_EVOLUTION_ALLOW_REAL_PROVIDERS'] = '1';
    try {
      await expect(
        run(
          ['-p', 'hello'],
          { executable: { requested: 'copilot', command: copilot, prefixArgs: [], foundAt: copilot, kind: 'native' } },
          { ...platform, spawner: { spawn } },
        ),
      ).rejects.toThrow(RealProviderSpawnBlockedError);
      expect(spawn).not.toHaveBeenCalled();
    } finally {
      delete process.env['GENESIS_EVOLUTION_ALLOW_REAL_PROVIDERS'];
    }
  });
});
