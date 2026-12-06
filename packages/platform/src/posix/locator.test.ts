import { describe, expect, it } from 'vitest';
import { fakeFs } from '../testing.ts';
import { createPosixLocator } from './locator.ts';

function locator(files: Parameters<typeof fakeFs>[0]) {
  return createPosixLocator({ fs: fakeFs(files) });
}

describe('posix executable locator', () => {
  it('returns the first executable file on PATH and skips files that are not executable', async () => {
    const resolution = await locator({
      '/opt/a/tool': { executable: false },
      '/opt/b/tool': { executable: true },
      '/opt/c/tool': { executable: true },
    }).resolve('tool', { PATH: '/opt/missing:/opt/a:/opt/b:/opt/c' });

    expect(resolution).toEqual({
      found: true,
      executable: {
        requested: 'tool',
        command: '/opt/b/tool',
        prefixArgs: [],
        foundAt: '/opt/b/tool',
        kind: 'native',
      },
    });
  });

  it('never searches the current directory', async () => {
    const files = { tool: { executable: true }, 'bin/tool': { executable: true } };

    expect(await locator(files).resolve('tool', { PATH: ':.:' })).toMatchObject({
      found: false,
      reason: 'not_found',
    });
    expect(await locator(files).resolve('bin/tool', { PATH: '' })).toMatchObject({
      found: false,
      reason: 'invalid_name',
    });
  });

  it('accepts an absolute path only when it is an executable file', async () => {
    const files = { '/usr/bin/tool': { executable: true }, '/usr/bin/data': { executable: false } };

    expect(await locator(files).resolve('/usr/bin/tool', {})).toMatchObject({ found: true });
    expect(await locator(files).resolve('/usr/bin/data', {})).toMatchObject({
      found: false,
      reason: 'not_found',
    });
  });
});
