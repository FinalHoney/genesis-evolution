import { defineConfig } from 'drizzle-kit';

// Used only by `npm run db:generate`, which needs no database connection.
export default defineConfig({
  dialect: 'postgresql',
  schema: './packages/kernel/src/db/schema.ts',
  out: './packages/kernel/migrations',
  strict: true,
  verbose: true,
});
