/* ==================================================================
 *  Placeholder image generator
 *  ------------------------------------------------------------------
 *  Writes every image the site references as a tasteful tonal PNG, so
 *  the layout is complete before the real photography exists.
 *
 *    npm run placeholders
 *
 *  It never overwrites a file that is already there, so once you drop
 *  a real photograph in at the same path it is safe to re-run.
 *  Use  --force  to regenerate everything.
 *
 *  Zero dependencies: PNGs are encoded here with node:zlib.
 * ================================================================== */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const FORCE = process.argv.includes('--force');

/* ------------------------------------------------------------------ */
/*  PNG encoding                                                      */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

/** rgb: Uint8Array of width*height*3 */
function encodePng(width, height, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    const src = y * stride;
    if (y === 0) {
      // First row has nothing above it: Sub.
      raw[rowStart] = 1;
      for (let x = 0; x < stride; x += 1) {
        const left = x >= 3 ? rgb[src + x - 3] : 0;
        raw[rowStart + 1 + x] = (rgb[src + x] - left) & 0xff;
      }
    } else {
      // Up: these images are near-vertical gradients, so each row is
      // almost identical to the one above and this compresses to almost
      // nothing.
      raw[rowStart] = 2;
      const prev = src - stride;
      for (let x = 0; x < stride; x += 1) {
        raw[rowStart + 1 + x] = (rgb[src + x] - rgb[prev + x]) & 0xff;
      }
    }
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ */
/*  5x7 bitmap font                                                   */
/* ------------------------------------------------------------------ */

const GLYPHS = {
  A: '01110,10001,10001,11111,10001,10001,10001',
  B: '11110,10001,10001,11110,10001,10001,11110',
  C: '01110,10001,10000,10000,10000,10001,01110',
  D: '11110,10001,10001,10001,10001,10001,11110',
  E: '11111,10000,10000,11110,10000,10000,11111',
  F: '11111,10000,10000,11110,10000,10000,10000',
  G: '01110,10001,10000,10111,10001,10001,01110',
  H: '10001,10001,10001,11111,10001,10001,10001',
  I: '11111,00100,00100,00100,00100,00100,11111',
  J: '00111,00010,00010,00010,00010,10010,01100',
  K: '10001,10010,10100,11000,10100,10010,10001',
  L: '10000,10000,10000,10000,10000,10000,11111',
  M: '10001,11011,10101,10101,10001,10001,10001',
  N: '10001,10001,11001,10101,10011,10001,10001',
  O: '01110,10001,10001,10001,10001,10001,01110',
  P: '11110,10001,10001,11110,10000,10000,10000',
  Q: '01110,10001,10001,10001,10101,10011,01101',
  R: '11110,10001,10001,11110,10100,10010,10001',
  S: '01111,10000,10000,01110,00001,00001,11110',
  T: '11111,00100,00100,00100,00100,00100,00100',
  U: '10001,10001,10001,10001,10001,10001,01110',
  V: '10001,10001,10001,10001,10001,01010,00100',
  W: '10001,10001,10001,10101,10101,11011,10001',
  X: '10001,10001,01010,00100,01010,10001,10001',
  Y: '10001,10001,01010,00100,00100,00100,00100',
  Z: '11111,00001,00010,00100,01000,10000,11111',
  0: '01110,10001,10011,10101,11001,10001,01110',
  1: '00100,01100,00100,00100,00100,00100,01110',
  2: '01110,10001,00001,00010,00100,01000,11111',
  3: '11111,00010,00100,00010,00001,10001,01110',
  4: '00010,00110,01010,10010,11111,00010,00010',
  5: '11111,10000,11110,00001,00001,10001,01110',
  6: '00110,01000,10000,11110,10001,10001,01110',
  7: '11111,00001,00010,00100,01000,01000,01000',
  8: '01110,10001,10001,01110,10001,10001,01110',
  9: '01110,10001,10001,01111,00001,00010,01100',
  '&': '01100,10010,10010,01100,10101,10010,01101',
  '-': '00000,00000,00000,11111,00000,00000,00000',
  '.': '00000,00000,00000,00000,00000,01100,01100',
  ':': '00000,01100,01100,00000,01100,01100,00000',
  '/': '00001,00010,00010,00100,01000,01000,10000',
  ' ': '00000,00000,00000,00000,00000,00000,00000',
};

const GLYPH_W = 5;
const GLYPH_H = 7;

function glyphRows(ch) {
  const g = GLYPHS[ch] ?? GLYPHS[' '];
  return g.split(',');
}

function textWidth(text, scale, tracking) {
  if (!text.length) return 0;
  return (
    text.length * GLYPH_W * scale + (text.length - 1) * tracking * scale
  );
}

/* ------------------------------------------------------------------ */
/*  Canvas                                                            */
/* ------------------------------------------------------------------ */

function createCanvas(width, height) {
  const data = new Uint8Array(width * height * 3);
  return {
    width,
    height,
    data,
    set(x, y, [r, g, b]) {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const i = (y * width + x) * 3;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    },
    blend(x, y, [r, g, b], alpha) {
      if (alpha <= 0) return;
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const i = (y * width + x) * 3;
      const a = Math.min(1, alpha);
      data[i] = Math.round(data[i] * (1 - a) + r * a);
      data[i + 1] = Math.round(data[i + 1] * (1 - a) + g * a);
      data[i + 2] = Math.round(data[i + 2] * (1 - a) + b * a);
    },
  };
}

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * A separable tonal field: colour(x, y) = verticalRamp(y) + edgeShade(x).
 *
 * Keeping it additively separable is deliberate. PNG's "Up" row filter
 * then reduces every row to a near-constant delta, which deflate packs
 * away to almost nothing - a 1200x1600 plate lands around 10 kB instead
 * of 200 kB. Visually it reads as a lit studio backdrop: a soft vertical
 * fall of light with the edges rolled off.
 */
function paintField(canvas, { top, bottom, glow, lightFrom = 0.26 }) {
  const { width: w, height: h, data } = canvas;

  // Vertical ramp: paper tone at the light end, deeper tone at the other,
  // with a highlight bloom placed a little above centre.
  // Rounded to whole levels on purpose - see the note above.
  const rowR = new Int16Array(h);
  const rowG = new Int16Array(h);
  const rowB = new Int16Array(h);
  for (let y = 0; y < h; y += 1) {
    const t = h > 1 ? y / (h - 1) : 0;
    const eased = t * t * (3 - 2 * t);
    let r = lerp(top[0], bottom[0], eased);
    let g = lerp(top[1], bottom[1], eased);
    let b = lerp(top[2], bottom[2], eased);

    // Highlight band - where the light lands.
    const d = (t - lightFrom) / 0.34;
    const bloom = Math.exp(-d * d) * 0.32;
    r += (glow[0] - r) * bloom;
    g += (glow[1] - g) * bloom;
    b += (glow[2] - b) * bloom;

    rowR[y] = Math.round(r);
    rowG[y] = Math.round(g);
    rowB[y] = Math.round(b);
  }

  // Horizontal edge shade, identical for every row.
  const colShade = new Int16Array(w);
  for (let x = 0; x < w; x += 1) {
    const u = w > 1 ? Math.abs((2 * x) / (w - 1) - 1) : 0;
    colShade[x] = Math.round(-14 * u * u * u);
  }

  for (let y = 0; y < h; y += 1) {
    const base = y * w * 3;
    const r = rowR[y];
    const g = rowG[y];
    const b = rowB[y];
    for (let x = 0; x < w; x += 1) {
      const sh = colShade[x];
      const i = base + x * 3;
      const vr = r + sh;
      const vg = g + sh;
      const vb = b + sh;
      data[i] = vr < 0 ? 0 : vr > 255 ? 255 : vr;
      data[i + 1] = vg < 0 ? 0 : vg > 255 ? 255 : vg;
      data[i + 2] = vb < 0 ? 0 : vb > 255 ? 255 : vb;
    }
  }
}

function drawRect(canvas, x0, y0, x1, y1, colour, alpha = 1) {
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) canvas.blend(x, y, colour, alpha);
  }
}

function drawFrame(canvas, inset, colour, alpha, thickness) {
  const { width: w, height: h } = canvas;
  drawRect(canvas, inset, inset, w - inset, inset + thickness, colour, alpha);
  drawRect(canvas, inset, h - inset - thickness, w - inset, h - inset, colour, alpha);
  drawRect(canvas, inset, inset, inset + thickness, h - inset, colour, alpha);
  drawRect(canvas, w - inset - thickness, inset, w - inset, h - inset, colour, alpha);
}

function drawText(canvas, text, { x, y, scale, tracking = 2, colour, alpha = 1 }) {
  const chars = text.toUpperCase().split('');
  let cursor = x;
  for (const ch of chars) {
    const rows = glyphRows(ch);
    for (let ry = 0; ry < GLYPH_H; ry += 1) {
      const row = rows[ry];
      for (let rx = 0; rx < GLYPH_W; rx += 1) {
        if (row[rx] !== '1') continue;
        drawRect(
          canvas,
          cursor + rx * scale,
          y + ry * scale,
          cursor + rx * scale + scale,
          y + ry * scale + scale,
          colour,
          alpha,
        );
      }
    }
    cursor += (GLYPH_W + tracking) * scale;
  }
}

function drawCenteredText(canvas, text, { y, scale, tracking = 2, colour, alpha = 1 }) {
  const w = textWidth(text, scale, tracking);
  drawText(canvas, text, {
    x: Math.round((canvas.width - w) / 2),
    y,
    scale,
    tracking,
    colour,
    alpha,
  });
}

/* ------------------------------------------------------------------ */
/*  Palettes - warm neutrals plus a few deeper tones for occasionwear */
/* ------------------------------------------------------------------ */

const PALETTES = [
  { top: [240, 234, 225], bottom: [206, 195, 180], glow: [252, 249, 244] },
  { top: [232, 224, 213], bottom: [184, 170, 153], glow: [250, 245, 237] },
  { top: [223, 213, 201], bottom: [160, 145, 130], glow: [245, 238, 229] },
  { top: [214, 205, 196], bottom: [132, 118, 105], glow: [238, 231, 222] },
  { top: [236, 226, 216], bottom: [168, 136, 104], glow: [252, 244, 234] },
  { top: [205, 196, 189], bottom: [96, 86, 78], glow: [230, 223, 216] },
  { top: [231, 221, 214], bottom: [147, 112, 84], glow: [249, 242, 235] },
  { top: [199, 193, 188], bottom: [72, 68, 64], glow: [226, 221, 216] },
];

/* Brand paper and gold, matching --color-porcelain and --color-gold in
 * globals.css. Kept in sync by hand: this script has no access to the
 * stylesheet, so a palette change has to be made in both places.
 *
 * --color-ink was here too, for the caption text in the corner of each
 * plate. The plates print only the wordmark now, so nothing read it. */
const PAPER = [247, 242, 232];
const GOLD = [212, 184, 118];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/* ------------------------------------------------------------------ */
/*  Image composition                                                 */
/* ------------------------------------------------------------------ */

/**
 * A placeholder plate: a tonal field with the wordmark centred in
 * muted gold, and nothing else on it.
 *
 * Nothing here is readable as information, which is the point. This
 * used to carry the word "placeholder", the filename turned into a
 * caption, and the plate number in the opposite corner - so a missing
 * photograph told a customer the slug of the product they were looking
 * at and announced that the site was unfinished. A photograph that has
 * not arrived yet should look like a plain branded tile, not like a
 * bug report.
 *
 * The wordmark is small and faint on purpose. An earlier version
 * centred a LARGE one on every plate, which competed with the real
 * logo in the header when it sat behind the hero. Watermark weight
 * keeps the mark centred without bringing that back.
 */
function composeImage(relPath, width, height, opts = {}) {
  const seed = hash(relPath);
  const palette = opts.palette ?? PALETTES[seed % PALETTES.length];
  // Vary where the light lands so a grid of plates is not uniform.
  const lightFrom = 0.18 + ((seed >> 3) % 24) / 100;
  const canvas = createCanvas(width, height);
  paintField(canvas, { ...palette, lightFrom });

  /* Scaled off the SHORTER edge so the mark carries the same visual
   * weight on a 900px instagram square and a 2400px hero band - about
   * 30% of the width of a portrait plate, which is the difference
   * between a branded tile and a speck nobody notices. The hero, being
   * much wider than it is tall, lands nearer 19% and so stays clear of
   * the real logo in the header above it. */
  const scale = Math.max(
    1,
    Math.min(12, Math.round(Math.min(width, height) / 150)),
  );

  /* Gold on a light plate and gold on a dark one are both legible, so
   * unlike the old caption this needs no light/dark branch. Alpha does
   * the muting: full-strength gold reads as a logo, half reads as a
   * watermark. */
  drawCenteredText(canvas, 'Y & ME', {
    y: Math.round((height - GLYPH_H * scale) / 2),
    scale,
    tracking: 3,
    colour: GOLD,
    alpha: 0.5,
  });

  return encodePng(width, height, canvas.data);
}

function composeAppIcon(size, { maskable = false } = {}) {
  const canvas = createCanvas(size, size);
  paintField(canvas, {
    top: [23, 63, 52],
    bottom: [11, 38, 32],
    glow: [44, 90, 75],
    lightFrom: 0.3,
  });

  const unit = Math.max(1, Math.round(size / 64));
  if (!maskable) {
    drawFrame(canvas, unit * 4, PAPER, 0.2, Math.max(1, Math.round(unit * 0.8)));
  }

  // 1/26 of the width per glyph row normally; smaller inside the safe zone.
  const scale = Math.max(1, Math.round(size / (maskable ? 34 : 26)));
  const y = Math.round((size - GLYPH_H * scale) / 2);
  drawCenteredText(canvas, 'YM', {
    y,
    scale,
    tracking: 2,
    colour: PAPER,
    alpha: 0.95,
  });
  return encodePng(size, size, canvas.data);
}

function composeIcon(size) {
  const canvas = createCanvas(size, size);
  paintField(canvas, {
    top: [23, 63, 52],
    bottom: [11, 38, 32],
    glow: [44, 90, 75],
    lightFrom: 0.3,
  });
  const unit = Math.max(1, Math.round(size / 64));
  drawFrame(canvas, unit * 4, PAPER, 0.2, Math.max(1, Math.round(unit * 0.8)));
  const scale = Math.max(1, Math.round(size / 26));
  const y = Math.round((size - GLYPH_H * scale) / 2);
  drawCenteredText(canvas, 'YM', {
    y,
    scale,
    tracking: 2,
    colour: PAPER,
    alpha: 0.95,
  });
  return encodePng(size, size, canvas.data);
}

function composeOg() {
  const width = 1200;
  const height = 630;
  const canvas = createCanvas(width, height);
  paintField(canvas, {
    top: [23, 63, 52],
    bottom: [11, 38, 32],
    glow: [44, 90, 75],
    lightFrom: 0.24,
  });
  // The card sits on emerald now, so the marks are paper and gold
  // rather than ink - ink on emerald would be invisible.
  drawFrame(canvas, 26, GOLD, 0.5, 2);
  drawCenteredText(canvas, 'Y & ME', {
    y: 212,
    scale: 16,
    tracking: 4,
    colour: PAPER,
    alpha: 0.95,
  });
  drawRect(canvas, width / 2 - 70, 356, width / 2 + 70, 358, GOLD, 0.9);
  drawCenteredText(canvas, 'contemporary indian womenswear', {
    y: 392,
    scale: 4,
    tracking: 4,
    colour: GOLD,
    alpha: 0.95,
  });
  drawCenteredText(canvas, 'yandm.in', {
    y: 470,
    scale: 3,
    tracking: 5,
    colour: PAPER,
    alpha: 0.6,
  });
  return encodePng(width, height, canvas.data);
}

/* ------------------------------------------------------------------ */
/*  Work out which images the site asks for                           */
/* ------------------------------------------------------------------ */

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

function collectTargets() {
  const targets = new Map(); // relPath -> { width, height, opts }

  const add = (rel, width, height, opts = {}) => {
    if (!targets.has(rel)) targets.set(rel, { width, height, opts });
  };

  /* Products + collection tiles, from the catalogue itself. */
  const productsSrc = read('src/data/products.ts');
  for (const m of productsSrc.matchAll(/'(\/images\/products\/[^']+\.png)'/g)) {
    add(m[1], 1200, 1600);
  }
  for (const m of productsSrc.matchAll(/'(\/images\/collections\/[^']+\.png)'/g)) {
    add(m[1], 1400, 1750);
  }

  /* Lookbook, using the dimensions declared alongside each entry. */
  const lookbookSrc = read('src/data/lookbook.ts');
  const lookRe =
    /src:\s*'(\/images\/lookbook\/[^']+\.png)'[\s\S]*?width:\s*(\d+),\s*height:\s*(\d+)/g;
  for (const m of lookbookSrc.matchAll(lookRe)) {
    add(m[1], Number(m[2]), Number(m[3]));
  }
  for (const m of lookbookSrc.matchAll(/'(\/images\/instagram\/[^']+\.png)'/g)) {
    add(m[1], 900, 900);
  }

  /* Editorial imagery referenced from components/pages.
   *
   * These used to carry a `caption` each, which the plate printed in
   * its bottom corner. Plates no longer print anything but the
   * wordmark, so the captions went with it rather than lingering as
   * data nothing reads. */
  /* The lookbook's own cover. Landscape, because the page opens on a
   * full-width plate rather than the portrait arch the home page
   * uses - the two were identical and read as the same hero twice. */
  add('/images/lookbook/cover.png', 2400, 1200);
  add('/images/hero/hero-primary.png', 2400, 1500);
  add('/images/hero/hero-portrait.png', 1200, 1600);
  add('/images/editorial/story-atelier.png', 1400, 1750);
  add('/images/editorial/story-fabric.png', 1400, 1050);
  add('/images/editorial/about-portrait.png', 1200, 1600);
  add('/images/editorial/about-detail.png', 1400, 1050);
  add('/images/editorial/contact-studio.png', 1200, 1500);
  add('/images/editorial/newsletter.png', 1800, 1000);

  return targets;
}

/* ------------------------------------------------------------------ */
/*  Run                                                               */
/* ------------------------------------------------------------------ */

function write(relPath, buffer) {
  const outPath = path.join(PUBLIC, relPath.replace(/^\//, ''));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (!FORCE && fs.existsSync(outPath)) return false;
  fs.writeFileSync(outPath, buffer);
  return true;
}

let written = 0;
let skipped = 0;

for (const [rel, { width, height, opts }] of collectTargets()) {
  const outPath = path.join(PUBLIC, rel.replace(/^\//, ''));
  if (!FORCE && fs.existsSync(outPath)) {
    skipped += 1;
    continue;
  }
  write(rel, composeImage(rel, width, height, opts));
  written += 1;
}

/* Open Graph card */
if (write('/images/og/og-default.png', composeOg())) written += 1;
else skipped += 1;

/* App icons - Next picks these up from src/app automatically */
const icons = [
  [path.join(ROOT, 'src/app/icon.png'), 512],
  [path.join(ROOT, 'src/app/apple-icon.png'), 180],
];
for (const [file, size] of icons) {
  if (!FORCE && fs.existsSync(file)) {
    skipped += 1;
    continue;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, composeIcon(size));
  written += 1;
}

/* PWA icons, referenced from the web app manifest */
const appIcons = [
  ['/icons/icon-192.png', 192, false],
  ['/icons/icon-512.png', 512, false],
  ['/icons/icon-maskable-192.png', 192, true],
  ['/icons/icon-maskable-512.png', 512, true],
];
for (const [rel, size, maskable] of appIcons) {
  if (write(rel, composeAppIcon(size, { maskable }))) written += 1;
  else skipped += 1;
}

console.log(
  `placeholders: ${written} written, ${skipped} already present` +
    (FORCE ? ' (forced)' : ''),
);
