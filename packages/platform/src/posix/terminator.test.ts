import { describe, expect, it } from 'vitest';
import { createPosixTerminator } from './terminator.ts';

type Signal = NodeJS.Signals | 0;

function esrch(): NodeJS.ErrnoException {
  return Object.assign(new Error('kill ESRCH'), { code: 'ESRCH' });
}

/** A process group that disappears once it has received `diesOn`, or never. */
function fakeGroup(diesOn: Signal | 'never' | 'already-gone') {
  const sent: Array<[number, Signal]> = [];
  let gone = diesOn === 'already-gone';
  const kill = (pid: number, signal: Signal) => {
    sent.push([pid, signal]);
    if (gone) throw esrch();
    if (signal !== 0 && signal === diesOn) gone = true;
  };
  return { kill, sent };
}

function terminator(kill: (pid: number, signal: Signal) => void) {
  return createPosixTerminator({
    kill,
    sleep: () => Promise.resolve(),
    graceMs: 10,
    killWaitMs: 10,
    pollIntervalMs: 1,
  });
}

describe('posix process-tree terminator', () => {
  it('signals the process group, not just the process', async () => {
    const group = fakeGroup('SIGTERM');

    const result = await terminator(group.kill).terminate(700);

    expect(result.confirmed).toBe(true);
    expect(group.sent[0]).toEqual([-700, 'SIGTERM']);
    expect(group.sent.some(([, signal]) => signal === 'SIGKILL')).toBe(false);
  });

  it('escalates to SIGKILL when the group ignores SIGTERM', async () => {
    const group = fakeGroup('SIGKILL');

    const result = await terminator(group.kill).terminate(700);

    expect(result.confirmed).toBe(true);
    expect(group.sent).toContainEqual([-700, 'SIGKILL']);
  });

  it('confirms immediately when the group is already gone', async () => {
    const group = fakeGroup('already-gone');

    expect((await terminator(group.kill).terminate(700)).confirmed).toBe(true);
    expect(group.sent).toEqual([[-700, 'SIGTERM']]);
  });

  it('does not confirm when the group survives SIGKILL', async () => {
    const group = fakeGroup('never');

    expect((await terminator(group.kill).terminate(700)).confirmed).toBe(false);
  });

  it('does not confirm when signalling is not permitted', async () => {
    const kill = () => {
      throw Object.assign(new Error('kill EPERM'), { code: 'EPERM' });
    };

    expect((await terminator(kill).terminate(700)).confirmed).toBe(false);
  });
});
