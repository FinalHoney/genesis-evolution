import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkDocs, REQUIRED_FILES } from './docs-check-lib.mjs';

const HEADER = '# Title\n\n- Authority class: 5 (Historical AI suggestion)\n- Status: Draft\n';

let root;

async function write(file, text) {
  const path = join(root, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

function adr(status, extra = '') {
  return `# ADR\n\n- Authority class: 2 (Accepted architectural decision)\n- Status: ${status}\n${extra}`;
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'genesis-evolution-docs-'));
  for (const file of REQUIRED_FILES) await write(file, HEADER);
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('docs:check', () => {
  it('passes a complete, consistent structure, including a correct supersession pair', async () => {
    await write('docs/adr/0001-first.md', adr('Superseded by 0002'));
    await write('docs/adr/0002-second.md', adr('Accepted', '- Supersedes: 0001\n'));
    await write('docs/handoffs/2026-12-06-01.md', HEADER);
    await write('CONTEXT_INDEX.md', `${HEADER}\n[handoff](docs/handoffs/2026-12-06-01.md) [web](https://example.com)\n`);

    expect(await checkDocs(root)).toEqual([]);
  });

  it('reports a missing required file', async () => {
    await rm(join(root, 'docs/STATUS.md'));

    expect(await checkDocs(root)).toEqual(['docs/STATUS.md: required file is missing']);
  });

  it('reports a broken link in an entry point', async () => {
    await write('CONTEXT_INDEX.md', `${HEADER}\n[gone](docs/adr/0099-missing.md#section)\n`);

    expect(await checkDocs(root)).toEqual([
      'CONTEXT_INDEX.md: link target does not exist: docs/adr/0099-missing.md#section',
    ]);
  });

  it('reports an entry point that has grown past its limit', async () => {
    await write('START_HERE.md', HEADER + 'line\n'.repeat(200));

    expect(await checkDocs(root)).toEqual([expect.stringMatching(/^START_HERE\.md: \d+ lines exceeds the limit/)]);
  });

  it('reports a document without an authority class', async () => {
    await write('docs/notes.md', '# Notes\n\nSome text.\n');

    expect(await checkDocs(root)).toEqual([expect.stringMatching(/^docs\/notes\.md: missing "- Authority class/)]);
  });

  it('reports an ADR with an invalid status', async () => {
    await write('docs/adr/0001-first.md', adr('Agreed'));

    expect(await checkDocs(root)).toEqual(['docs/adr/0001-first.md: missing or invalid "- Status:" line']);
  });

  it('reports supersession that is not recorded on both ADRs', async () => {
    await write('docs/adr/0001-first.md', adr('Superseded by 0002'));
    await write('docs/adr/0002-second.md', adr('Accepted'));
    await write('docs/adr/0003-third.md', adr('Accepted'));
    await write('docs/adr/0004-fourth.md', adr('Accepted', '- Supersedes: 0003, 0009\n'));

    expect(await checkDocs(root)).toEqual([
      'docs/adr/0002-second.md: must state "- Supersedes: 0001"',
      'docs/adr/0003-third.md: status must be "Superseded by 0004"',
      'docs/adr/0004-fourth.md: supersedes 0009, which does not exist',
    ]);
  });

  it('reports a context index that does not point at the latest handoff', async () => {
    await write('docs/handoffs/2026-12-06-01.md', HEADER);
    await write('docs/handoffs/2026-12-07-01.md', HEADER);
    await write('CONTEXT_INDEX.md', `${HEADER}\n[handoff](docs/handoffs/2026-12-06-01.md)\n`);

    expect(await checkDocs(root)).toEqual([
      'CONTEXT_INDEX.md: does not point at the latest handoff, docs/handoffs/2026-12-07-01.md',
    ]);
  });
});
