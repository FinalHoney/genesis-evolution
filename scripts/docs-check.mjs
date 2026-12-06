// Usage: npm run docs:check
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDocs } from './docs-check-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const problems = await checkDocs(root);

if (problems.length === 0) {
  console.log('docs:check passed: knowledge structure is consistent.');
} else {
  console.error(`docs:check found ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
}
