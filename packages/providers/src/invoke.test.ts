import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { AgentProvider, ProviderTask } from './contract.ts';
import { InvocationPreconditionError, invokeProvider } from './invoke.ts';
import { MockProvider, type MockBehaviour, type MockProviderOptions } from './mock/mock-provider.ts';
import { STRUCTURED_OUTPUT_ONLY } from './restrictions.ts';

const OutputSchema = z.object({
  files: z.array(z.object({ path: z.string(), content: z.string() })),
});
const VALID_OUTPUT = { files: [{ path: 'nav.html', content: '<nav></nav>' }] };

const TASK: ProviderTask = {
  taskId: 'task-1',
  kind: 'generate_candidate',
  instructions: 'Produce a navigation component.',
  input: { slot: 0 },
  restrictions: STRUCTURED_OUTPUT_ONLY,
};

let workdir: string;
beforeEach(async () => {
  workdir = await mkdtemp(join(tmpdir(), 'genesis-evolution-invoke-'));
});
afterEach(async () => {
  await rm(workdir, { recursive: true, force: true });
});

function invoke(provider: AgentProvider, overrides: { timeoutMs?: number; signal?: AbortSignal } = {}) {
  return invokeProvider(provider, TASK, OutputSchema, {
    timeoutMs: 1_000,
    workdir,
    backstopGraceMs: 30,
    ...overrides,
  });
}

function scripted(behaviour: MockBehaviour, options: MockProviderOptions = {}) {
  return new MockProvider({ ...options, script: [behaviour] });
}

describe('invokeProvider with the mock provider', () => {
  it('returns schema-validated output and the usage the provider reported', async () => {
    const provider = scripted({ type: 'succeed', output: VALID_OUTPUT, usage: { totalTokens: 42 } });

    const outcome = await invoke(provider);

    expect(outcome).toMatchObject({
      status: 'succeeded',
      providerId: 'mock',
      output: VALID_OUTPUT,
      usage: { totalTokens: 42 },
      enforcedRestrictions: STRUCTURED_OUTPUT_ONLY.required,
    });
    expect(provider.invocations).toMatchObject([{ callIndex: 0, workdir, behaviour: 'succeed' }]);
  });

  it('is deterministic: the same script and tasks give the same results in the same order', async () => {
    const run = async () => {
      const provider = new MockProvider({
        script: [{ type: 'fail', failureClass: 'PROVIDER_ERROR' }],
        respond: (task, callIndex) => ({
          type: 'succeed',
          output: { files: [{ path: `${task.taskId}-${callIndex}.html`, content: '' }] },
        }),
      });
      const outcomes = [];
      for (let index = 0; index < 3; index += 1) {
        const { durationMs: _ignored, ...rest } = await invoke(provider);
        outcomes.push(rest);
      }
      return outcomes;
    };

    const first = await run();

    expect(first.map((outcome) => outcome.status)).toEqual(['failed', 'succeeded', 'succeeded']);
    expect(await run()).toEqual(first);
  });

  it.each([
    ['unavailable', { available: false }, 'UNAVAILABLE'],
    ['signed out', { authenticated: false }, 'AUTH_REQUIRED'],
    [
      'unable to enforce a restriction',
      { enforceable: ['no_shell_execution', 'no_file_writes', 'no_external_tool_servers'] },
      'RESTRICTION_UNENFORCEABLE',
    ],
  ] as const)('does not invoke a provider that is %s', async (_label, options, failureClass) => {
    const provider = scripted({ type: 'succeed', output: VALID_OUTPUT }, options);

    const outcome = await invoke(provider);

    expect(outcome).toMatchObject({ status: 'failed', failureClass });
    expect(provider.executeCount).toBe(0);
  });

  it('fails closed when a restriction is missing from the verification, or verification throws', async () => {
    const silent = scripted({ type: 'succeed', output: VALID_OUTPUT });
    silent.verifyRestrictions = async () => ({ controls: [] });
    const broken = scripted({ type: 'succeed', output: VALID_OUTPUT });
    broken.verifyRestrictions = async () => {
      throw new Error('version probe failed');
    };

    for (const provider of [silent, broken]) {
      expect(await invoke(provider)).toMatchObject({
        status: 'failed',
        failureClass: 'RESTRICTION_UNENFORCEABLE',
      });
      expect(provider.executeCount).toBe(0);
    }
  });

  it('does not invoke the provider when the request was already cancelled', async () => {
    const provider = scripted({ type: 'succeed', output: VALID_OUTPUT });

    const outcome = await invoke(provider, { signal: AbortSignal.abort() });

    expect(outcome).toMatchObject({ status: 'failed', failureClass: 'CANCELLED' });
    expect(provider.executeCount).toBe(0);
  });

  it.each(['checkAvailability', 'checkAuth', 'verifyRestrictions'] as const)(
    'does not continue after cancellation during %s',
    async (stage) => {
      const provider = scripted({ type: 'succeed', output: VALID_OUTPUT });
      const controller = new AbortController();
      vi.spyOn(provider, stage).mockImplementation(async () => {
        await Promise.resolve();
        controller.abort();
        return {
          available: true, authenticated: true, detail: 'ready',
          controls: STRUCTURED_OUTPUT_ONLY.required.map(restriction => ({ restriction, enforced: true, control: 'mock' })),
        };
      });
      const auth = vi.spyOn(provider, 'checkAuth');
      const verify = vi.spyOn(provider, 'verifyRestrictions');

      const outcome = await invoke(provider, { signal: controller.signal });
      expect(provider.executeCount).toBe(0);
      if (stage === 'checkAvailability') expect(auth).not.toHaveBeenCalled();
      if (stage !== 'verifyRestrictions') expect(verify).not.toHaveBeenCalled();
      expect(outcome).toMatchObject({ status: 'failed', failureClass: 'CANCELLED' });
    },
  );

  it('returns on cancellation without waiting for auth, and ignores its late success', async () => {
    const provider = scripted({ type: 'succeed', output: VALID_OUTPUT });
    const controller = new AbortController();
    let finishAuth: (() => void) | undefined;
    provider.checkAuth = () => new Promise(resolve => {
      finishAuth = () => resolve({ authenticated: true, detail: 'late' });
      controller.abort();
    });
    const verify = vi.spyOn(provider, 'verifyRestrictions');
    expect(await invoke(provider, { signal: controller.signal })).toMatchObject({ failureClass: 'CANCELLED' });
    expect(finishAuth).toBeDefined();
    finishAuth?.();
    await new Promise(resolve => setImmediate(resolve));
    expect(verify).not.toHaveBeenCalled();
    expect(provider.executeCount).toBe(0);
  });

  it('does not pass through an invalid adapter failure classification', async () => {
    const provider = scripted({ type: 'fail', failureClass: 'PROVIDER_ERROR' });
    const execute = provider.execute.bind(provider);
    provider.execute = async (...args) => {
      const raw = await execute(...args);
      Reflect.set(raw, 'failureClass', 'not-a-class');
      return raw;
    };
    expect(await invoke(provider)).toMatchObject({ status: 'failed', failureClass: 'OUTCOME_UNKNOWN' });
  });

  it.each(['checkAvailability', 'checkAuth', 'verifyRestrictions'] as const)(
    'bounds a silent %s before execution',
    async (stage) => {
      const provider = scripted({ type: 'succeed', output: VALID_OUTPUT });
      const probe = vi.spyOn(provider, stage).mockImplementation(() => new Promise<never>(() => {}));
      const outcome = await invoke(provider, { timeoutMs: 30 });
      expect(probe).toHaveBeenCalledOnce();
      expect(outcome).toMatchObject({ status: 'failed', failureClass: 'TIMEOUT' });
      expect(provider.executeCount).toBe(0);
    },
    1000,
  );

  it.each(['enforcedRestrictions', 'observedViolations', 'usage'])(
    'blocks an uncertain run when its envelope omits %s',
    async (field) => {
      const provider = scripted({ type: 'succeed', output: VALID_OUTPUT });
      const execute = provider.execute.bind(provider);
      provider.execute = async (...args) => {
        const raw = await execute(...args);
        Reflect.deleteProperty(raw, field);
        return raw;
      };
      const outcome = await invoke(provider);
      expect(outcome).toMatchObject({ status: 'failed', failureClass: 'OUTCOME_UNKNOWN', usage: null });
      expect(outcome).not.toHaveProperty('output');
    },
  );

  it.each([
    [
      'the agent was seen acting outside its profile',
      {
        type: 'succeed',
        output: VALID_OUTPUT,
        observedViolations: [{ restriction: 'no_shell_execution', detail: 'ran a shell command' }],
      },
      'RESTRICTION_VIOLATION',
    ],
    [
      'the run was not actually restricted as required',
      { type: 'succeed', output: VALID_OUTPUT, enforcedRestrictions: ['no_shell_execution'] },
      'RESTRICTION_VIOLATION',
    ],
    [
      'the output does not match the schema',
      { type: 'succeed', output: { files: 'not an array' } },
      'INVALID_OUTPUT',
    ],
  ] as const)('discards the output when %s', async (_label, behaviour, failureClass) => {
    const outcome = await invoke(scripted(behaviour));

    expect(outcome).toMatchObject({ status: 'failed', failureClass });
    expect(outcome).not.toHaveProperty('output');
  });

  it('reports a timeout only when the run is known to have stopped', async () => {
    const stopped = await invoke(scripted({ type: 'hang' }), { timeoutMs: 20 });
    const unconfirmed = await invoke(scripted({ type: 'hang', terminationConfirmed: false }), {
      timeoutMs: 20,
    });

    expect(stopped).toMatchObject({ status: 'failed', failureClass: 'TIMEOUT' });
    expect(unconfirmed).toMatchObject({ status: 'failed', failureClass: 'OUTCOME_UNKNOWN' });
  });

  it('cancels a running invocation through the abort signal', async () => {
    const controller = new AbortController();
    const pending = invoke(scripted({ type: 'hang' }), { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);

    expect(await pending).toMatchObject({ status: 'failed', failureClass: 'CANCELLED' });
  });

  it('treats an adapter that throws or never answers as an unknown outcome', async () => {
    const thrown = await invoke(scripted({ type: 'throw' }));
    const silent = await invoke(scripted({ type: 'never_settle' }), { timeoutMs: 10 });

    expect(thrown).toMatchObject({ status: 'failed', failureClass: 'OUTCOME_UNKNOWN' });
    expect(silent).toMatchObject({ status: 'failed', failureClass: 'OUTCOME_UNKNOWN' });
  });

  it('passes a provider-reported failure through with its usage', async () => {
    const provider = scripted({
      type: 'fail',
      failureClass: 'QUOTA_EXHAUSTED',
      message: 'limit reached',
      usage: { requests: 1 },
    });

    expect(await invoke(provider)).toMatchObject({
      status: 'failed',
      failureClass: 'QUOTA_EXHAUSTED',
      message: 'limit reached',
      usage: { requests: 1 },
    });
  });

  it('rejects a task that weakens the restriction profile, without invoking the provider', async () => {
    const provider = scripted({ type: 'succeed', output: VALID_OUTPUT });
    const weakened: ProviderTask = { ...TASK, restrictions: { required: ['no_shell_execution'] } };

    await expect(
      invokeProvider(provider, weakened, OutputSchema, { timeoutMs: 1_000, workdir }),
    ).rejects.toThrow(InvocationPreconditionError);
    expect(provider.executeCount).toBe(0);
  });

  it('rejects a working directory that is relative, missing or not empty', async () => {
    const provider = scripted({ type: 'succeed', output: VALID_OUTPUT });
    const occupied = await mkdtemp(join(tmpdir(), 'genesis-evolution-invoke-occupied-'));
    await writeFile(join(occupied, 'leftover.txt'), 'from an earlier attempt');

    try {
      for (const bad of ['relative/dir', join(workdir, 'missing'), occupied]) {
        await expect(
          invokeProvider(provider, TASK, OutputSchema, { timeoutMs: 1_000, workdir: bad }),
        ).rejects.toThrow(InvocationPreconditionError);
      }
      expect(provider.executeCount).toBe(0);
    } finally {
      await rm(occupied, { recursive: true, force: true });
    }
  });
});
