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
 * ================================================================== */

const PRODUCT = '/product/fiorella-wrap-dress';

async function addFirstAvailableSize(page: import('@playwright/test').Page) {
  await page.goto(PRODUCT);
  // The size row is a group of buttons; take the first that is not sold out.
  const size = page.locator('button[aria-pressed]').first();
  if (await size.count()) await size.click();
  await page.getByRole('button', { name: /add to bag/i }).click();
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

  test('locks the page behind it, and unlocks on close', async ({ page }) => {
    const panel = await addFirstAvailableSize(page);
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  });
});
