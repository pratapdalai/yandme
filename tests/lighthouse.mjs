/**
 * Lighthouse, mobile profile, against a running production build.
 *
 *   npm start &
 *   node tests/lighthouse.mjs
 *
 * Uses the Chromium Playwright already downloaded, so there is no
 * second browser to install. Scores are written to the console and to
 * tests/lighthouse/<page>.json.
 *
 * A caveat worth knowing before reading the numbers: these are run on
 * a developer laptop against localhost, with Lighthouse's simulated
 * throttling. Real-world scores on Hostinger over an Indian mobile
 * network will be lower. Treat them as a floor on the markup and a
 * guide to what to fix, not as a promise about the live site.
 */
import fs from 'node:fs';
import path from 'node:path';

import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:3100';
const PAGES = [
  { path: '/', name: 'home' },
  { path: '/shop', name: 'shop' },
  { path: '/product/fiorella-wrap-dress', name: 'product' },
];

const OUT = 'tests/lighthouse';
fs.mkdirSync(OUT, { recursive: true });

/* Launch Chromium with a fixed debugging port so Lighthouse can
 * attach to the same instance Playwright started. */
const PORT = 9222;
const browser = await chromium.launch({
  args: [`--remote-debugging-port=${PORT}`],
});

const results = [];

try {
  for (const target of PAGES) {
    process.stdout.write(`  ${target.name} … `);

    const run = await lighthouse(
      `${BASE}${target.path}`,
      {
        port: PORT,
        output: 'json',
        logLevel: 'error',
        onlyCategories: [
          'performance',
          'accessibility',
          'best-practices',
          'seo',
        ],
        formFactor: 'mobile',
        screenEmulation: {
          mobile: true,
          width: 412,
          height: 823,
          deviceScaleFactor: 1.75,
          disabled: false,
        },
      },
    );

    if (!run?.lhr) {
      console.log('failed');
      continue;
    }

    const c = run.lhr.categories;
    const score = (key) => Math.round((c[key]?.score ?? 0) * 100);
    const row = {
      page: target.name,
      performance: score('performance'),
      accessibility: score('accessibility'),
      bestPractices: score('best-practices'),
      seo: score('seo'),
      lcp: run.lhr.audits['largest-contentful-paint']?.displayValue ?? '-',
      cls: run.lhr.audits['cumulative-layout-shift']?.displayValue ?? '-',
      tbt: run.lhr.audits['total-blocking-time']?.displayValue ?? '-',
    };
    results.push(row);
    fs.writeFileSync(
      path.join(OUT, `${target.name}.json`),
      JSON.stringify(run.lhr, null, 2),
    );
    console.log('done');
  }
} finally {
  await browser.close();
}

console.log('');
console.table(results);

/* The targets from the brief. Reported, not enforced: a score is a
 * measurement of this machine on this run, and failing a build on it
 * would make the build flaky rather than the site fast. */
const TARGETS = { performance: 90, accessibility: 95, bestPractices: 95 };
console.log('\nAgainst the targets (performance 90, a11y 95, best practices 95):');
for (const row of results) {
  const misses = Object.entries(TARGETS)
    .filter(([key, want]) => row[key] < want)
    .map(([key, want]) => `${key} ${row[key]} < ${want}`);
  console.log(`  ${row.page}: ${misses.length ? misses.join(', ') : 'all met'}`);
}
