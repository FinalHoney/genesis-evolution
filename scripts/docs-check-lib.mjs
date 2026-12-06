// Consistency checks for the repository knowledge structure.
// Portable: plain Node, no shell, no dependencies.
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';

export const REQUIRED_FILES = [
  'START_HERE.md',
  'AGENTS.md',
  'CONTEXT_INDEX.md',
  'docs/VISION.md',
  'docs/PRODUCT.md',
  'docs/ARCHITECTURE.md',
  'docs/ROADMAP.md',
  'docs/OPEN_QUESTIONS.md',
  'docs/STATUS.md',
  'docs/adr/README.md',
  'docs/requirements/README.md',
  'docs/plans/PHASE_0_1.md',
  'docs/handoffs/TEMPLATE.md',
  'docs/setup/WINDOWS.md',
  'docs/setup/MACOS.md',
  'docs/setup/LINUX.md',
];

/** Entry points every session reads. Limits are in lines and keep the start set small. */
export const ENTRY_POINT_LINE_LIMITS = {
  'START_HERE.md': 120,
  'AGENTS.md': 160,
  'CONTEXT_INDEX.md': 120,
};

const AUTHORITY_HEADER = /^- Authority class: [1-5] \(.+\)$/m;
const HEADER_LINES = 12;
const ADR_FILE = /^(\d{4})-[a-z0-9-]+\.md$/;
const ADR_STATUS = /^- Status: (Proposed|Accepted|Rejected|Deprecated|Superseded by (\d{4}))$/m;
const ADR_SUPERSEDES = /^- Supersedes: (.+)$/m;
const HANDOFF_FILE = /^\d{4}-\d{2}-\d{2}-\d{2}\.md$/;
const MARKDOWN_LINK = /\[[^\]]*\]\(([^)\s]+)\)/g;

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function markdownFiles(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...(await markdownFiles(path)));
    else if (entry.name.endsWith('.md')) found.push(path);
  }
  return found;
}

function show(root, path) {
  return relative(root, path).split(sep).join('/');
}

async function checkLinks(root, file, problems) {
  const text = await readFile(file, 'utf8');
  const targets = new Set([...text.matchAll(MARKDOWN_LINK)].map(([, target]) => target));
  for (const target of targets) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) continue;
    const path = resolve(dirname(file), target.split('#')[0]);
    if (!(await exists(path))) problems.push(`${show(root, file)}: link target does not exist: ${target}`);
  }
}

async function checkAdrs(root, problems) {
  const directory = join(root, 'docs', 'adr');
  if (!(await exists(directory))) return;
  const adrs = new Map();
  for (const name of (await readdir(directory)).sort()) {
    const match = ADR_FILE.exec(name);
    if (match === null) continue;
    const number = match[1];
    if (adrs.has(number)) {
      problems.push(`docs/adr/${name}: ADR number ${number} is used more than once`);
      continue;
    }
    const text = await readFile(join(directory, name), 'utf8');
    const status = ADR_STATUS.exec(text);
    if (status === null) problems.push(`docs/adr/${name}: missing or invalid "- Status:" line`);
    const supersedes = ADR_SUPERSEDES.exec(text)?.[1].match(/\d{4}/g) ?? [];
    adrs.set(number, { name, supersededBy: status?.[2] ?? null, supersedes });
  }

  for (const [number, adr] of adrs) {
    if (adr.supersededBy !== null) {
      const successor = adrs.get(adr.supersededBy);
      if (successor === undefined) {
        problems.push(`docs/adr/${adr.name}: superseded by ${adr.supersededBy}, which does not exist`);
      } else if (!successor.supersedes.includes(number)) {
        problems.push(`docs/adr/${successor.name}: must state "- Supersedes: ${number}"`);
      }
    }
    for (const older of adr.supersedes) {
      const predecessor = adrs.get(older);
      if (predecessor === undefined) {
        problems.push(`docs/adr/${adr.name}: supersedes ${older}, which does not exist`);
      } else if (predecessor.supersededBy !== number) {
        problems.push(`docs/adr/${predecessor.name}: status must be "Superseded by ${number}"`);
      }
    }
  }
}

async function checkLatestHandoff(root, problems) {
  const directory = join(root, 'docs', 'handoffs');
  const index = join(root, 'CONTEXT_INDEX.md');
  if (!(await exists(directory)) || !(await exists(index))) return;
  const latest = (await readdir(directory)).filter((name) => HANDOFF_FILE.test(name)).sort().pop();
  if (latest === undefined) return;
  if (!(await readFile(index, 'utf8')).includes(`docs/handoffs/${latest}`)) {
    problems.push(`CONTEXT_INDEX.md: does not point at the latest handoff, docs/handoffs/${latest}`);
  }
}

/** Returns a list of problems; an empty list means the knowledge structure is consistent. */
export async function checkDocs(root) {
  const problems = [];

  for (const file of REQUIRED_FILES) {
    if (!(await exists(join(root, file)))) problems.push(`${file}: required file is missing`);
  }

  for (const [file, limit] of Object.entries(ENTRY_POINT_LINE_LIMITS)) {
    const path = join(root, file);
    if (!(await exists(path))) continue;
    const lines = (await readFile(path, 'utf8')).split('\n').length;
    if (lines > limit) problems.push(`${file}: ${lines} lines exceeds the limit of ${limit}`);
    await checkLinks(root, path, problems);
  }

  const documents = Object.keys(ENTRY_POINT_LINE_LIMITS).map((file) => join(root, file));
  if (await exists(join(root, 'docs'))) documents.push(...(await markdownFiles(join(root, 'docs'))));
  for (const path of documents) {
    if (!(await exists(path))) continue;
    const header = (await readFile(path, 'utf8')).split('\n').slice(0, HEADER_LINES).join('\n');
    if (!AUTHORITY_HEADER.test(header)) {
      problems.push(`${show(root, path)}: missing "- Authority class: N (...)" in the first ${HEADER_LINES} lines`);
    }
  }

  await checkAdrs(root, problems);
  await checkLatestHandoff(root, problems);
  return problems;
}
