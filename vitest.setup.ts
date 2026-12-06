// Automated tests must never reach a real subscription provider.
// The spawn guard refuses real provider binaries whenever VITEST is set; this
// file makes that precondition explicit and removes any inherited opt-in.
if (!process.env.VITEST) {
  throw new Error('Test setup expected to run under Vitest.');
}
delete process.env.GENESIS_EVOLUTION_ALLOW_REAL_PROVIDERS;
