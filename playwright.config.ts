import { defineConfig, devices } from '@playwright/test';

/* ==================================================================
 *  Playwright
 *  ------------------------------------------------------------------
 *  Runs against a PRODUCTION build, started by Playwright itself.
 *
 *  Not the dev server: `next dev` injects an error overlay, ships
 *  unminified CSS and skips optimisations, so measuring layout
 *  against it answers a question nobody asked. The thing that has to
 *  fit on a 320px phone is the thing customers get.
 * ================================================================== */

const PORT = Number(process.env.PW_PORT ?? 3100);
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts$/,

  /* Layout assertions are deterministic. A retry here would only hide
   * a real intermittent failure. */
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  /* 75s, not 45s.
   *
   * Every route here renders on demand - the CSP nonce in the root
   * layout opts the whole site out of static HTML - so a navigation is
   * a full server render with database queries behind it. Four workers
   * asking for that at once, on a laptop also running the build output,
   * put a cold route a little over 45s often enough to lose about one
   * test per full run. The pool was already raised for the same reason;
   * this is the other half of it. Nothing here is slow on purpose, so a
   * test that needs more than 75s is a real finding. */
  timeout: 75_000,
  expect: { timeout: 7_000 },

  reporter: [
    ['list'],
    ['html', { outputFolder: 'tests/report', open: 'never' }],
  ],

  use: {
    /* The spread goes FIRST: anything after it wins. With it last, as
     * it was, every override below was silently discarded. */
    ...devices['Desktop Chrome'],
    baseURL: BASE_URL,
    /* Scale 1 keeps screenshots small and comparable - we are
     * measuring layout, not rendering fidelity. */
    deviceScaleFactor: 1,
    hasTouch: true,
    viewport: { width: 1280, height: 800 },
  },

  webServer: {
    command: `node --env-file-if-exists=.env.local node_modules/next/dist/bin/next start -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      /* A bigger pool than production's.
       *
       * Every route on this site renders on demand and queries MySQL, so
       * four browser workers against a five-connection pool queue behind
       * each other: navigations were timing out at 45s under load, which
       * looked like a flaky test and was actually the test server being
       * starved. Production keeps 5 on purpose - shared hosting caps
       * concurrent connections - and this only raises it for the suite. */
      DATABASE_POOL_SIZE: '25',
    },
  },
});
