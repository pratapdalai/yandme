import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'drizzle-kit';

/**
 * drizzle-kit runs as its own binary, so Next's .env.local loading does not
 * apply. Read it here - a few lines beats another dependency.
 */
function loadLocalEnv() {
  for (const file of ['.env.local', '.env']) {
    const full = path.join(process.cwd(), file);
    if (!fs.existsSync(full)) continue;

    for (const rawLine of fs.readFileSync(full, 'utf8').split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const eq = line.indexOf('=');
      if (eq === -1) continue;

      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}

loadLocalEnv();

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  dialect: 'mysql',
  casing: 'snake_case',
  dbCredentials: {
    // Only `push` and `studio` connect; `generate` works offline.
    url: process.env.DATABASE_URL ?? 'mysql://localhost:3306/yandme',
  },
  verbose: true,
  strict: true,
});
