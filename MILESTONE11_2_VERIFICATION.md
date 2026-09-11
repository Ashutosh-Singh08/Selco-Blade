# Milestone 11.2 Verification Guide

## 1. Upgrade safely

Keep your working `server/.env` from M11.1.

From the project root:

```bash
npm install
npm run sync:applications
npm run dev
```

The migration is safe to rerun because application groups are upserted and product links use set semantics.

## 2. Verify Applications admin tab

Sign in as `SALES` or `SUPER_ADMIN` and open:

`/admin/catalog`

Open **Applications**.

Expected:
- Foam & Cushioning
- Textile & Fabric
- Leather & Synthetics
- Rubber, EVA & Cork
- Tissue & Conversion
- Food Processing

You can create/edit an application, change its order, and activate/deactivate it.

## 3. Verify the redesigned Product editor

Open **Products** in Admin → Catalogue.

Expected layout:
- Basic information
- Applications
- Commercial rules
- Customer-facing content
- Technical specifications
- clear bottom action bar

Labels must sit above bordered form controls with consistent spacing.

## 4. Verify multiple applications

Create or edit a test product and select at least three applications, e.g.:

- Foam & Cushioning
- Textile & Fabric
- Leather & Synthetics

Save the product, reopen it, and confirm all three remain selected.

Open the public product detail page and confirm the linked application chips appear.

## 5. Verify Activate / Deactivate

In the admin product list:

- ACTIVE product → **Deactivate** button is visible.
- INACTIVE product → **Activate** button is visible.

Deactivate a test product. It should stop appearing in the public catalogue.

Activate it again. It should become visible again.

The same action is also available in the product editor.

## 6. Verify public Applications page

Open:

`/applications`

Expected:
- database-backed responsive application cards,
- linked product count,
- cards are clickable,
- desktop: multi-column layout,
- mobile: single-column layout.

Click an application such as Leather & Synthetics.

Expected route:

`/applications/leather-synthetics`

The page should show only products linked to that application.

## 7. Verify Products application filter

Open:

`/products`

Choose an application filter. The URL should include:

`?application=<slug>`

Only products linked to that application should be returned.

A product linked to several applications should appear under every relevant application filter.

## 8. Verify Home application cards

The Home page application cards are now loaded from MongoDB and deep-link to their specific application pages instead of all pointing to `/applications`.

## 9. Regression checks

Check that these still work:
- customer product detail/cart for active STANDARD/BOTH products,
- customer quote flow,
- M10 invoices,
- M8 manufacturing,
- M9 shipping,
- M11 admin role separation.

Run locally:

```bash
npm test
npm run build
```
