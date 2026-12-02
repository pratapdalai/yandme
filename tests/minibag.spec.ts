import { expect, test } from '@playwright/test';

/* ==================================================================
 *  The add-to-bag flow
 *  ------------------------------------------------------------------
 *  Choose a size, add, and check the panel that follows: that it
 *  appears, says the right things, and can be dismissed three ways -
 *  the close button, Escape, and a click outside.
 *
 *  Also that focus is trapped while it is open and handed back when it
 *  closes, which is the part that is easy to ship broken because it
 *  looks identical either way with a mouse.
 *
 *  Every test here puts a real piece in a real bag, which reserves a
 *  real unit of stock, so every test empties its bag afterwards. That
 *  is not tidiness. The seed gives each size five units; there are
 *  seven tests in this file; and nothing released what they took until
 *  the housekeeping job next ran, ten minutes later. So the sixth and
 *  seventh adds got "sold out" instead of a panel, and the file failed
 *  one or two tests on one run and none on the next depending on
 *  whether the job had fired in between. It looked like a flaky
 *  dialog; it was the suite eating the shop.
 * ================================================================== */

const PRODUCT = '/product/fiorella-wrap-dress';

/* Hand the stock back. Removing the line releases the reservation,
 * which is the same path a customer takes - so this also keeps the
 * remove button honest. */
test.afterEach(async ({ page }, testInfo) => {
  /* The hook spends the test's own budget, so it gets its own. Emptying
   * the bag is a page render and a server action per line on top of
   * whatever the test already did, and with four workers against one
   * dev-sized connection pool that was enough to run the clock out on
   * a test whose every assertion had already passed. */
  testInfo.setTimeout(testInfo.timeout + 30_000);

  /* domcontentloaded, not the default load, and once more if the first
   * try is aborted: an add can still be revalidating as the test ends,
   * and the router refresh that follows supersedes this navigation. */
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await page.goto('/cart', { waitUntil: 'domcontentloaded' });
      break;
    } catch (error) {
      if (attempt === 1) throw error;
    }
  }

  /* Counted down rather than looping until the button is gone. The
   * remove is a server action, so there is no navigation to wait on -
   * the honest signal is the row leaving, and a bounded loop cannot
   * spin if it never does. */
  const removes = page.getByRole('button', { name: /^remove$/i });
  for (let left = await removes.count(); left > 0; left -= 1) {
    await removes.first().click();
    await expect(removes).toHaveCount(left - 1, { timeout: 10_000 });
  }
});

async function addFirstAvailableSize(page: import('@playwright/test').Page) {
  await page.goto(PRODUCT);
  // The size row is a group of buttons; take the first that is not sold out.
  const size = page.locator('button[aria-pressed]').first();
  if (await size.count()) await size.click();
  /* Scoped to the form, not to the page. The product page carries
   * three controls that submit this one form - the button in the page
   * and one in each sticky bar - so an unscoped name matches more than
   * one of them as soon as a bar is showing. */
  await page.locator('#add-to-bag').getByRole('button').click();
  return page.getByRole('dialog', { name: /bag/i });
}

test.describe('mini bag', () => {
  test('opens after adding, with the piece, its size and a subtotal', async ({
    page,
  }) => {
    const panel = await addFirstAvailableSize(page);
    await expect(panel).toBeVisible();

    await expect(panel.getByText(/added to your bag/i)).toBeVisible();
    await expect(panel.getByText(/^Size /)).toBeVisible();
    await expect(panel.getByText(/subtotal/i)).toBeVisible();
    await expect(panel.getByRole('link', { name: /^checkout$/i })).toBeVisible();
    await expect(panel.getByRole('link', { name: /view bag/i })).toBeVisible();
  });

  test('closes on Escape', async ({ page }) => {
    const panel = await addFirstAvailableSize(page);
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  });

  test('closes on the close button', async ({ page }) => {
    const panel = await addFirstAvailableSize(page);
    await panel.getByRole('button', { name: /^close$/i }).click();
    await expect(panel).toBeHidden();
  });

  test('closes on a click outside', async ({ page }) => {
    const panel = await addFirstAvailableSize(page);
    // The backdrop is a button so it is reachable by keyboard too.
    await page.getByRole('button', { name: /close the bag/i }).click();
    await expect(panel).toBeHidden();
  });

  test('traps Tab inside the panel and returns focus on close', async ({
    page,
  }) => {
    const panel = await addFirstAvailableSize(page);
    await expect(panel).toBeVisible();

    /* Tab well past the number of focusable things inside, and check we
     * never landed outside. A trap that merely wraps once is not a trap. */
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await panel.evaluate(
        (el) => el.contains(document.activeElement),
      );
      expect(inside, `focus escaped the panel after ${i + 1} tabs`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    // Focus goes back to the page, not to the top of the document.
    const returned = await page.evaluate(
      () => document.activeElement?.tagName ?? 'NONE',
    );
    expect(returned).not.toBe('BODY');
  });

  /* The lock fixes <body>.
   *
   * It was `overflow: hidden` on <html>, which holds the page still
   * and takes away the scrollport the header is sticky against - so
   * opening this from halfway down a page sent the header off the top
   * of the screen with the panel attached to it. See
   * src/lib/use-overlay.ts. This assertion moved with the
   * implementation, and the one below it checks what that broke. */
  test('locks the page behind it, and unlocks on close', async ({ page }) => {
    const panel = await addFirstAvailableSize(page);
    await expect(page.locator('body')).toHaveCSS('position', 'fixed');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page.locator('body')).not.toHaveCSS('position', 'fixed');
  });

  /* The header must still be on screen behind it. */
  test('leaves the sticky header where it was', async ({ page }) => {
    await page.goto(PRODUCT);
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(400);

    const size = page.locator('button[aria-pressed]').first();
    if (await size.count()) await size.click();
    const add = page.locator('#add-to-bag').getByRole('button');
    await add.dispatchEvent('click');
    await expect(page.getByRole('dialog', { name: /bag/i })).toBeVisible();

    const header = await page.evaluate(() =>
      Math.round(document.querySelector('header')!.getBoundingClientRect().y),
    );
    expect(header, 'header stayed at the top of the viewport').toBe(0);
  });

  /* The bug that moving the lock was meant to fix.
   *
   * The size is chosen BEFORE the scroll is set, and the add is
   * dispatched rather than clicked. Playwright scrolls a target into
   * view before clicking it, which it must - so with the order the
   * other way round, the test's own setup moved the scroll position it
   * then asserted had not moved. Whether it moved depended on whether
   * the size row happened to be on screen at 500px, which depended on
   * how far the lazy images below had got, which is why this failed
   * about one run in three and passed on its own every time.
   *
   * A dispatched click still runs a submit button's activation
   * behaviour, so the form posts exactly as it would from a real one. */
  test('keeps the reader where they were', async ({ page }) => {
    await page.goto(PRODUCT);

    const size = page.locator('button[aria-pressed]').first();
    if (await size.count()) await size.click();
    const add = page.locator('#add-to-bag').getByRole('button');
    await expect(add).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => Math.round(window.scrollY));
    expect(before).toBeGreaterThan(400);

    await add.dispatchEvent('click');
    const panel = page.getByRole('dialog', { name: /bag/i });
    await expect(panel).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    const after = await page.evaluate(() => Math.round(window.scrollY));
    expect(Math.abs(after - before)).toBeLessThan(40);
  });
});
