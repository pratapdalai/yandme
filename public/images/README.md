# Images

Everything the site shows, and where each file belongs.

> **Read this first if you are adding product photographs.**
> Product photography does **not** go in this folder. The live catalogue
> is in the database, and photographs are uploaded through
> **Admin → Products → *the product* → Upload**, which writes them
> outside the application directory (`UPLOAD_DIR`) and serves them from
> `/uploads/…`. Files in `products/` here are only the **seed** — the
> set `npm run db:seed` loads into an empty database. Dropping a file
> here will not change the live shop.
>
> Everything else on this page — collections, hero, editorial, lookbook,
> instagram — *is* served straight from this folder, so those you do
> replace by hand.

---

## The rules, for every photograph

| | |
| --- | --- |
| **Shape** | Portrait **3:4** for products and collection tiles. The card crops to 3:4 regardless, so anything else loses its edges. |
| **Size** | At least **1200 × 1600**. Bigger is fine — Next resizes per screen. Smaller goes soft on a retina phone. |
| **Format** | **WebP**, quality ~82. JPG and PNG work, but WebP is roughly a third of the weight for the same picture. |
| **Background** | The same **plain warm off-white** on every product shot. One consistent backdrop is what makes a grid of separate photographs read as one collection. |
| **Colour** | sRGB. Anything else shifts in the browser. |
| **Weight** | Aim under 300 KB per file after export. |

Write a real **alt** description for every image as you upload it — what
the garment *is*, not the product name. It is what a blind customer
hears and what Google reads.

---

## Where each kind of image lives

### `products/`

Seed photography only — see the note at the top.

The existing files are flat and numbered, which is the layout
`src/data/products.ts` and the placeholder generator both expect:

```
products/alba-organza-saree-1.png     ← card image, and first in the gallery
products/alba-organza-saree-2.png     ← shown on hover
products/alba-organza-saree-3.png     ← rest of the gallery
```

**For a new piece, prefer a folder per product.** It stays readable once
a product has six shots, and it keeps the names meaningful rather than
ordinal:

```
products/<slug>/front.webp            ← card image
products/<slug>/back.webp             ← hover image
products/<slug>/detail-1.webp         ← gallery, in order
products/<slug>/detail-2.webp
```

Either layout works. The order is what matters: **first is the card,
second is the hover, the rest fill the gallery** — the same order the
admin's drag-to-reorder sets on real uploads.

### `collections/<slug>.webp`

One tile per category, **1400 × 1750** (4:5). The slug must match the
category id, so `collections/sarees.webp` serves `/collections/sarees`.

### `hero/`

```
hero/hero-primary.webp     2400 × 1500, wide — the home page band
hero/hero-portrait.webp    1200 × 1600 — the arch beside the headline
```

### `editorial/`

Used by About, the story section and Contact. Replace in place:

```
editorial/story-atelier.webp     1400 × 1750
editorial/story-fabric.webp      1400 × 1050
editorial/about-portrait.webp    1200 × 1600
editorial/about-detail.webp      1400 × 1050
editorial/contact-studio.webp    1200 × 1500   ← the studio
editorial/newsletter.webp        1800 × 1000
```

### `lookbook/plate-XX.webp`

Numbered from `01`. Each plate's `width` and `height` are declared
beside it in `src/data/lookbook.ts` — **set those to the real pixel
size of your file**, or the page jumps as the image loads. `span`
(`full`, `wide`, `half`, `third`) decides how much of the grid it takes.

### `instagram/post-N.webp`

Square, **900 × 900**, numbered from 1.

### `og/og-default.png`

The preview card when someone shares the site. **Exactly 1200 × 630** —
this one is not flexible, the platforms crop anything else.

---

## Placeholders

Every image here is currently a generated placeholder: a tonal plate
with the You & Me wordmark centred in muted gold. They are produced by
`scripts/generate-placeholders.mjs`.

```bash
npm run placeholders                              # fill in what is missing
node scripts/generate-placeholders.mjs --force    # regenerate everything
```

The plain run **never overwrites an existing file**, so once a real
photograph is at a path it is safe to run again — your photograph stays.
`--force` overwrites, so do not use it after real photographs land.

They carry no caption, no filename and no plate number by design. A
photograph that has not arrived yet should look like a plain branded
tile to a customer, not announce that the site is unfinished. If you add
a new image path to the code, add it to `collectTargets()` in that
script so a plate exists until the real one is shot.

---

## The two icons

`src/app/icon.png` (512 × 512) and `src/app/apple-icon.png` (180 × 180)
are the browser tab and home-screen icons. They live under `src/app/`,
not here — Next picks them up from there automatically. The PWA icons in
`public/icons/` are generated by the same script.
