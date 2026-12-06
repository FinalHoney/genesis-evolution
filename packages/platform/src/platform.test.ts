import { dirname, parse } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createPlatform, UnsupportedPlatformError } from './index.ts';

describe('createPlatform', () => {
  it('finds a real program on the real filesystem of the system running the tests', async () => {
    // The Node binary running this test is the one program guaranteed to exist everywhere.
    const resolution = await createPlatform().locator.resolve(parse(process.execPath).name, {
      PATH: dirname(process.execPath),
      PATHEXT: process.env['PATHEXT'],
    });

    expect(resolution.found && resolution.executable.command.toLowerCase()).toBe(
      process.execPath.toLowerCase(),
    );
  });

  it('refuses an operating system that has no implementation', () => {
    expect(() => createPlatform('freebsd', {})).toThrow(UnsupportedPlatformError);
  });

  it('passes only start-up variables to a Windows child, matching names without regard to case', () => {
    const env = createPlatform('win32', {}).baseEnv({
      Path: 'C:\\bin',
      SYSTEMROOT: 'C:\\Windows',
      OPENAI_API_KEY: 'secret',
      GITHUB_TOKEN: 'secret',
      DATABASE_URL: 'postgres://secret',
    });

    expect(env).toEqual({ Path: 'C:\\bin', SYSTEMROOT: 'C:\\Windows' });
  });

  it.each(['linux', 'darwin'])('passes only start-up variables to a %s child', (nodePlatform) => {
    const env = createPlatform(nodePlatform, {}).baseEnv({
      PATH: '/usr/bin',
      HOME: '/home/someone',
      path: 'wrong-case',
      OPENAI_API_KEY: 'secret',
      GEMINI_API_KEY: 'secret',
    });

    expect(env).toEqual({ PATH: '/usr/bin', HOME: '/home/someone' });
  });
});
