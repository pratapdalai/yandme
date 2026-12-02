import { expect, test, type Page } from '@playwright/test';

/* ==================================================================
 *  Every page, at every width
 *  ------------------------------------------------------------------
 *  Five assertions per page per width:
 *
 *    1. the document is no wider than the viewport
 *    2. no single element sticks out past the right edge
 *    3. no visible text is under 13px
 *    4. every control is at least 44x44
 *    5. headings are not clipped by their own box
 *
 *  Why these five: they are the failures you cannot see from a
 *  desktop and that a customer on a phone hits immediately. A
 *  horizontal scrollbar on a product page is the difference between
 *  an order and a closed tab.
 *
 *  Run against a production build, not the dev server - dev injects
 *  its own overlay and different CSS, so it measures the wrong thing.
 * ================================================================== */

const WIDTHS = [
  { w: 320, h: 568, name: '320-iphone-se1' },
  { w: 360, h: 800, name: '360-android' },
  { w: 375, h: 667, name: '375-iphone-se' },
  { w: 390, h: 844, name: '390-iphone-14' },
  { w: 412, h: 915, name: '412-pixel' },
  { w: 430, h: 932, name: '430-iphone-max' },
  /* 500 and 1040 are in the brief for a reason: 500 is the widest
   * phone-ish width before the tablet layout, and 1040 sits inside
   * the 1024-1180 band where the header used to wrap. */
  { w: 500, h: 900, name: '500-wide-phone' },
  { w: 600, h: 960, name: '600-small-tablet' },
  { w: 768, h: 1024, name: '768-ipad' },
  { w: 820, h: 1180, name: '820-ipad-air' },
  { w: 1024, h: 768, name: '1024-landscape-tablet' },
  { w: 1040, h: 800, name: '1040-small-laptop' },
  { w: 1280, h: 800, name: '1280-laptop' },
  { w: 1366, h: 768, name: '1366-laptop' },
  { w: 1536, h: 960, name: '1536-desktop' },
  { w: 1440, h: 900, name: '1440-desktop' },
  { w: 1920, h: 1080, name: '1920-wide' },
  { w: 844, h: 390, name: '844x390-phone-landscape' },
];

const PAGES = [
  { path: '/', name: 'home' },
  { path: '/shop', name: 'shop' },
  { path: '/collections/dresses', name: 'collection' },
  { path: '/product/fiorella-wrap-dress', name: 'product-in-stock' },
  { path: '/cart', name: 'cart-empty' },
  { path: '/lookbook', name: 'lookbook' },
  { path: '/about', name: 'about' },
  { path: '/contact', name: 'contact' },
  { path: '/size-guide', name: 'size-guide' },
  { path: '/policies/shipping-returns', name: 'policy' },
  { path: '/search?q=silk', name: 'search-results' },
  { path: '/search?q=zzzzzz', name: 'search-empty' },
  { path: '/wishlist', name: 'wishlist' },
  { path: '/not-a-real-page', name: '404' },
];

/** Minimum legible size, and minimum comfortable tap target. */
const MIN_FONT_PX = 13;
const MIN_TAP_PX = 44;

type Overflow = { tag: string; cls: string; right: number; text: string };

async function findOverflow(page: Page, viewportWidth: number) {
  return page.evaluate((limit) => {
    const out: Overflow[] = [];
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      // Deliberately-clipped scrollers are allowed to be wider inside.
      let parent = el.parentElement;
      let insideScroller = false;
      while (parent) {
        const ps = getComputedStyle(parent);
        if (ps.overflowX === 'auto' || ps.overflowX === 'scroll' || ps.overflowX === 'hidden') {
          insideScroller = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (insideScroller) continue;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right > limit + 1) {
        out.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.getAttribute('class') ?? '').slice(0, 90),
          right: Math.round(rect.right),
          text: (el.textContent ?? '').trim().slice(0, 40),
        });
      }
    }
    return out.slice(0, 6);
  }, viewportWidth);
}

async function findTinyText(page: Page) {
  return page.evaluate((min) => {
    const out: { text: string; size: number; cls: string }[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const text = (node.textContent ?? '').trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);

      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;

      /* Decorative by declaration. The rotating seal sets type on a
       * circular path at a size nobody reads - it is an ornament, and
       * measuring it as prose was this test being wrong rather than
       * the design. Anything aria-hidden is excluded for the same
       * reason: it is not offered to the reader as text. */
      if (el.closest('[aria-hidden="true"]')) continue;

      // Screen-reader-only text is never seen, so its size is moot.
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      if (style.clipPath === 'inset(50%)' || (style.position === 'absolute' && rect.width < 2)) continue;

      const size = parseFloat(style.fontSize);
      if (size && size < min) {
        out.push({ text: text.slice(0, 40), size: Math.round(size * 100) / 100, cls: (el.getAttribute('class') ?? '').slice(0, 70) });
      }
    }
    return out.slice(0, 8);
  }, MIN_FONT_PX);
}

async function findSmallTargets(page: Page) {
  return page.evaluate((min) => {
    const out: { tag: string; w: number; h: number; label: string; cls: string }[] = [];
    const selector = 'a[href], button, input:not([type=hidden]), select, textarea, [role=button]';
    for (const el of Array.from(document.querySelectorAll(selector))) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      /* Visually hidden until focused - the skip link is 1x1 at rest
       * and full size the moment you tab to it, which is the whole
       * point of it. Measuring it at rest was this test being wrong. */
      if (el.classList.contains('sr-only') || rect.width <= 2 || rect.height <= 2) continue;

      /* Parked off-screen. The spam honeypot sits at left: -9999px
       * inside a 1px clipped box: it renders at its natural size, so
       * its own rect looks like a small control, but no person can
       * ever see or reach it. */
      if (rect.right < 0 || rect.bottom < 0) continue;

      /* WCAG 2.5.8 exempts a target whose size is "constrained by the
       * line-height of non-target text" - a link in a sentence, a
       * breadcrumb, a product name inside a heading. Padding those to
       * 44px would put a visible gap under every product title and
       * inside every paragraph, which is worse for everyone than the
       * thing it fixes.
       *
       * The test is the wording of the exception: is this link's
       * height just its line of text, or has someone given it padding
       * and made it a control? A breadcrumb is 23px because its text
       * is 23px tall. A filter chip is 37px because it has padding -
       * no exemption, it should be 44.
       *
       * NOT a check of computed display. An inline-block link inside
       * a flex container blockifies to `display: block`, so half the
       * breadcrumbs on this site report as block-level while being
       * exactly the inline text the exception describes. */
      if (el.tagName === 'A') {
        const inTextFlow = el.closest(
          'p, li, h1, h2, h3, h4, h5, h6, td, dd, dt, figcaption, label, address',
        );
        /* Measured against the TALLER of the link's own line-height
         * and its parent's: a link sitting in a paragraph inherits the
         * paragraph's leading, and several of ours add a couple of
         * pixels of padding to clear their underline. Six pixels of
         * slack covers that without letting a padded control through -
         * a filter chip is 13px over its line box, not 3. */
        const own = parseFloat(style.lineHeight);
        const parentLine = el.parentElement
          ? parseFloat(getComputedStyle(el.parentElement).lineHeight)
          : NaN;
        const line = Math.max(
          Number.isFinite(own) ? own : 0,
          Number.isFinite(parentLine) ? parentLine : 0,
        );
        const textOnly = line > 0 && rect.height <= line + 6;
        if (inTextFlow && textOnly) continue;
      }

      /* Rounded, deliberately. Sub-pixel layout means a button styled
       * to exactly 44px measures 43.996 at some zoom levels, and
       * failing a build on a four-thousandth of a pixel is noise, not
       * an accessibility finding. */
      if (Math.round(rect.height) < min || Math.round(rect.width) < min) {
        out.push({
          tag: el.tagName.toLowerCase(),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
          label: ((el.textContent ?? '') || el.getAttribute('aria-label') || '').trim().slice(0, 24),
          cls: (el.getAttribute('class') ?? '').slice(0, 60),
        });
      }
    }
    return out.slice(0, 8);
  }, MIN_TAP_PX);
}

async function findClippedHeadings(page: Page) {
  return page.evaluate(() => {
    const out: { text: string; scrollW: number; clientW: number }[] = [];
    for (const el of Array.from(document.querySelectorAll('h1, h2, h3'))) {
      const style = getComputedStyle(el);
      if (style.display === 'none') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0) continue;

      /* Visually hidden headings are clipped on purpose - that is what
       * sr-only means. They exist so a screen reader has a landmark
       * where the design has only whitespace, and measuring one for
       * visual clipping is asking the wrong question of it. */
      if (el.classList.contains('sr-only') || rect.width <= 2) continue;
      // Horizontal clipping: content wider than the box, with hidden overflow.
      if (
        el.scrollWidth > el.clientWidth + 2 &&
        (style.overflowX === 'hidden' || style.overflow === 'hidden')
      ) {
        out.push({
          text: (el.textContent ?? '').trim().slice(0, 40),
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
        });
      }
    }
    return out;
  });
}

for (const size of WIDTHS) {
  test.describe(`${size.w}x${size.h}`, () => {
    test.use({ viewport: { width: size.w, height: size.h } });

    for (const target of PAGES) {
      test(`${target.name}`, async ({ page }, testInfo) => {
        const response = await page.goto(target.path, {
          waitUntil: 'domcontentloaded',
        });
        // 404 is the expected status for the 404 page.
        expect(response?.status(), `${target.path} responded`).toBeLessThan(500);

        // Let fonts settle; a FOUT changes every measurement below.
        await page.evaluate(() => document.fonts?.ready);
        await page.waitForTimeout(150);

        await page.screenshot({
          path: `tests/screenshots/${size.name}/${target.name}.png`,
          fullPage: false,
        });

        const docWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        expect(
          docWidth,
          `${target.path} scrolls horizontally at ${size.w}px`,
        ).toBeLessThanOrEqual(size.w + 1);

        const overflowing = await findOverflow(page, size.w);
        expect(
          overflowing,
          `${target.path}: elements past the right edge`,
        ).toEqual([]);

        const tiny = await findTinyText(page);
        expect(tiny, `${target.path}: text under ${MIN_FONT_PX}px`).toEqual([]);

        const small = await findSmallTargets(page);
        expect(
          small,
          `${target.path}: tap targets under ${MIN_TAP_PX}px`,
        ).toEqual([]);

        const clipped = await findClippedHeadings(page);
        expect(clipped, `${target.path}: clipped headings`).toEqual([]);

        testInfo.annotations.push({ type: 'width', description: String(size.w) });
      });
    }
  });
}
