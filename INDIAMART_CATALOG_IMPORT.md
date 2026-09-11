# Selco IndiaMART catalogue import

This patch adds an idempotent `seed:indiamart-catalog` script and local catalogue images extracted from the screenshots supplied by the client/user.

## Run

From the project root:

```bash
npm run sync:applications
npm run seed:indiamart-catalog
```

The script removes only explicit `DEMO-*` storefront products, then creates/updates the verified client products by stable SKU.

## Price rule

Every imported price is the visible IndiaMART screenshot price **plus ₹200**, as requested. The script sets the final value directly, so rerunning it does not add another ₹200.

| SKU | Product | Old screenshot price | Website price |
|---|---|---:|---:|
| SEL-IM-001 | Tissue Paper Cutting Band Knives (5 Meter) | ₹1,000 | ₹1,200 |
| SEL-IM-002 | Band Knife Blades For Splitting Leather | ₹2,000 | ₹2,200 |
| SEL-IM-003 | Tissue Paper Cutting Knives | ₹900 | ₹1,100 |
| SEL-IM-004 | EVA Foam Cutting Saw Blade Tool | ₹2,000 | ₹2,200 |
| SEL-IM-005 | 15inch Round Paper Cutting Blade | ₹5,000 | ₹5,200 |
| SEL-IM-006 | 14inch Round Paper Cutting Blade | ₹4,800 | ₹5,000 |
| SEL-IM-007 | 10inch Round Paper Cutting Blade | ₹4,200 | ₹4,400 |
| SEL-IM-008 | Eva Sheet Splitting Machine Blade | ₹2,600 | ₹2,800 |
| SEL-IM-009 | Band Knife Blade for Tissue | ₹1,200 | ₹1,400 |
| SEL-IM-010 | Toothed Edge Band Knife Blade, for Industrial | ₹1,000 | ₹1,200 |
| SEL-IM-011 | Eva Sheet Band Knives | ₹2,000 | ₹2,200 |
| SEL-IM-012 | Round Circle Cutter | ₹6,000 | ₹6,200 |

## Organisation

Products are deduplicated across IndiaMART category pages instead of creating a duplicate product for every category listing.

Categories used:
- Bandknife Blades
- Paper Cutting Blades
- Industrial Cutters

Application tags used:
- Tissue & Conversion
- Leather & Synthetics
- Foam & Cushioning
- Rubber, EVA & Cork
- Industrial & Metal Cutting

A single product can carry multiple application tags.

## Important source-quality note

The uploaded **Band Knives** full-page screenshot is only 230 px wide. Several of its 11 product names/specification blocks are not readable at a level where they can be imported safely. This patch deliberately does **not invent** those unreadable catalogue rows. The 12 products above come from the supplied category screenshots whose names, prices and key details can be read with confidence.

To finish the remaining Band Knives rows exactly, provide a higher-resolution screenshot/PDF of that one category page or individual product screenshots.
