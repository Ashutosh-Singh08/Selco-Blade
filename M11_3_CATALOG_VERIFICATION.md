# M11.3 Client Catalogue Import — Verification

## 1. Keep your existing environment
Do not replace `server/.env`.

## 2. Install/update dependencies
```bash
npm install
```

## 3. Ensure application groups and import the verified client catalogue
```bash
npm run sync:applications
npm run seed:indiamart-catalog
```

Expected result:
- demo `DEMO-*` storefront products are removed
- 12 verified client products are created/updated
- product images are linked from `client/public/catalog/indiamart/`
- every imported product is ACTIVE
- application tags are assigned
- the final price is the screenshot price + ₹200

The import is idempotent. Running it again updates the same SKUs and **does not add another ₹200**.

## 4. Start the site
```bash
npm run dev
```

Open:
- `http://localhost:5173/products`
- `http://localhost:5173/applications`
- `http://localhost:5173/admin/catalog`

## 5. Check prices
- Tissue Paper Cutting Band Knives (5 Meter): ₹1,200
- Band Knife Blades For Splitting Leather: ₹2,200
- Tissue Paper Cutting Knives: ₹1,100
- EVA Foam Cutting Saw Blade Tool: ₹2,200
- 15inch Round Paper Cutting Blade: ₹5,200
- 14inch Round Paper Cutting Blade: ₹5,000
- 10inch Round Paper Cutting Blade: ₹4,400
- Eva Sheet Splitting Machine Blade: ₹2,800
- Band Knife Blade for Tissue: ₹1,400
- Toothed Edge Band Knife Blade, for Industrial: ₹1,200
- Eva Sheet Band Knives: ₹2,200
- Round Circle Cutter: ₹6,200

## 6. Check application filtering
Examples:
- `/products?application=tissue-conversion` should show the tissue/paper products.
- `/products?application=leather-synthetics` should show the leather splitting blade.
- `/products?application=rubber-eva-cork` should show EVA products.
- `/products?application=foam-cushioning` should show EVA/foam products.
- `/products?application=industrial-metal-cutting` should show the industrial/toothed/cutter products.

## 7. Check Admin
Admin → Catalogue → Products should show the imported products as ACTIVE. Open a product and verify:
- image
- price
- category
- application chips
- technical specifications
- Activate/Deactivate action

## Source-quality limitation
The supplied `Band Knives` full-page screenshot is only 230 px wide. Several of its 11 rows are not readable enough to identify names/specifications safely. This import intentionally includes only the 12 products whose details are legible across the supplied screenshots. A higher-resolution Band Knives page is required to add the remaining rows without inventing data.
