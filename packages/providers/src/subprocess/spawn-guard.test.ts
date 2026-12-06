import type { ResolvedExecutable } from '@genesis-evolution/platform';
import { describe, expect, it } from 'vitest';
import { detectRealProvider, evaluateSpawnGuard } from './spawn-guard.ts';

function executable(overrides: Partial<ResolvedExecutable>): ResolvedExecutable {
  return {
    requested: 'tool',
    command: '/usr/bin/tool',
    prefixArgs: [],
    foundAt: '/usr/bin/tool',
    kind: 'native',
    ...overrides,
  };
}

const COPILOT = executable({
  requested: 'copilot',
  command: 'C:\\Programs\\copilot-shim\\copilot.exe',
  foundAt: 'C:\\Programs\\copilot-shim\\copilot.exe',
});

describe('spawn guard', () => {
  it('recognises a real provider by program name, on either path style', () => {
    expect(detectRealProvider(COPILOT)).toBe('copilot');
    expect(detectRealProvider(executable({ command: '/opt/homebrew/bin/agy', foundAt: '/opt/homebrew/bin/agy' }))).toBe(
      'agy',
    );
  });

  it('recognises a real provider behind an npm launcher that resolved to Node', () => {
    const viaNode = executable({
      requested: 'cx',
      command: 'C:\\node\\node.exe',
      prefixArgs: ['C:\\npm\\node_modules\\@openai\\codex\\bin\\main.js'],
      foundAt: 'C:\\npm\\cx.cmd',
      kind: 'node-shim',
    });

    expect(detectRealProvider(viaNode)).toBe('codex');
  });

  it('does not flag unrelated programs', () => {
    const node = executable({
      requested: 'fake-cli',
      command: '/usr/bin/node',
      prefixArgs: ['/repo/test/fixtures/fake-cli.mjs'],
    });

    expect(evaluateSpawnGuard(node, { VITEST: 'true' })).toEqual({ allowed: true });
  });

  it('refuses a real provider unless the operator opted in', () => {
    expect(evaluateSpawnGuard(COPILOT, {})).toMatchObject({ allowed: false, provider: 'copilot' });
    expect(evaluateSpawnGuard(COPILOT, { GENESIS_EVOLUTION_ALLOW_REAL_PROVIDERS: 'true' })).toMatchObject({
      allowed: false,
    });
    expect(evaluateSpawnGuard(COPILOT, { GENESIS_EVOLUTION_ALLOW_REAL_PROVIDERS: '1' })).toEqual({ allowed: true });
  });

  it('always refuses a real provider while tests are running, even with the opt-in', () => {
    const optedIn = { GENESIS_EVOLUTION_ALLOW_REAL_PROVIDERS: '1' };

    expect(evaluateSpawnGuard(COPILOT, { ...optedIn, VITEST: 'true' })).toMatchObject({ allowed: false });
    expect(evaluateSpawnGuard(COPILOT, { ...optedIn, NODE_ENV: 'test' })).toMatchObject({ allowed: false });
  });
});
