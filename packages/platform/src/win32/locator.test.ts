import { describe, expect, it } from 'vitest';
import { fakeFs } from '../testing.ts';
import { createWin32Locator } from './locator.ts';

const NODE = 'C:\\node\\node.exe';

const CURRENT_SHIM = [
  '@ECHO off',
  'GOTO start',
  ':find_dp0',
  'SET dp0=%~dp0',
  'EXIT /b',
  ':start',
  'SETLOCAL',
  'CALL :find_dp0',
  'IF EXIST "%dp0%\\node.exe" (',
  '  SET "_prog=%dp0%\\node.exe"',
  ') ELSE (',
  '  SET "_prog=node"',
  ')',
  'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@vendor\\tool\\bin\\tool.js" %*',
].join('\r\n');

const LEGACY_SHIM = '@"%~dp0\\node.exe"  "%~dp0\\node_modules\\tool\\cli.js" %*\r\n';

function locator(files: Parameters<typeof fakeFs>[0]) {
  return createWin32Locator({ fs: fakeFs(files), nodeExecutable: NODE });
}

describe('win32 executable locator', () => {
  it('searches PATH in order and applies PATHEXT in order', async () => {
    const resolution = await locator({
      'C:\\one\\tool.cmd': { text: 'echo unrelated' },
      'C:\\one\\tool.exe': {},
      'C:\\two\\tool.exe': {},
    }).resolve('tool', { Path: 'C:\\missing;C:\\one;C:\\two', PATHEXT: '.COM;.EXE;.BAT;.CMD' });

    expect(resolution).toEqual({
      found: true,
      executable: {
        requested: 'tool',
        command: 'C:\\one\\tool.exe',
        prefixArgs: [],
        foundAt: 'C:\\one\\tool.exe',
        kind: 'native',
      },
    });
  });

  it('replaces an npm launcher with Node and the script it points at', async () => {
    const resolution = await locator({
      'C:\\npm\\tool.cmd': { text: CURRENT_SHIM },
      'C:\\npm\\node_modules\\@vendor\\tool\\bin\\tool.js': {},
    }).resolve('tool', { PATH: 'C:\\npm' });

    expect(resolution).toEqual({
      found: true,
      executable: {
        requested: 'tool',
        command: NODE,
        prefixArgs: ['C:\\npm\\node_modules\\@vendor\\tool\\bin\\tool.js'],
        foundAt: 'C:\\npm\\tool.cmd',
        kind: 'node-shim',
      },
    });
  });

  it('understands the older npm launcher format', async () => {
    const resolution = await locator({
      'C:\\npm\\tool.cmd': { text: LEGACY_SHIM },
      'C:\\npm\\node_modules\\tool\\cli.js': {},
    }).resolve('tool', { PATH: 'C:\\npm' });

    expect(resolution.found && resolution.executable.prefixArgs).toEqual([
      'C:\\npm\\node_modules\\tool\\cli.js',
    ]);
  });

  it('refuses a batch file it cannot bypass instead of using a later match or a shell', async () => {
    const resolution = await locator({
      'C:\\one\\tool.cmd': { text: '@echo off\r\npowershell -File something.ps1 %*' },
      'C:\\two\\tool.exe': {},
    }).resolve('tool', { PATH: 'C:\\one;C:\\two' });

    expect(resolution).toMatchObject({ found: false, reason: 'unsupported_launcher' });
  });

  it('refuses a launcher whose target is missing', async () => {
    const resolution = await locator({ 'C:\\npm\\tool.cmd': { text: CURRENT_SHIM } }).resolve('tool', {
      PATH: 'C:\\npm',
    });

    expect(resolution).toMatchObject({ found: false, reason: 'unsupported_launcher' });
  });

  it('never searches the current directory', async () => {
    const files = { 'tool.exe': {}, '.\\tool.exe': {}, 'sub\\tool.exe': {} };

    expect(await locator(files).resolve('tool', { PATH: '.;' })).toMatchObject({
      found: false,
      reason: 'not_found',
    });
    expect(await locator(files).resolve('sub\\tool', { PATH: '' })).toMatchObject({
      found: false,
      reason: 'invalid_name',
    });
  });

  it('accepts an absolute path with or without its extension', async () => {
    const files = { 'C:\\bin\\tool.exe': {} };

    expect(await locator(files).resolve('C:\\bin\\tool', {})).toMatchObject({ found: true });
    expect(await locator(files).resolve('C:\\bin\\tool.exe', {})).toMatchObject({ found: true });
    expect(await locator(files).resolve('C:\\bin\\other', {})).toMatchObject({
      found: false,
      reason: 'not_found',
    });
  });
});
