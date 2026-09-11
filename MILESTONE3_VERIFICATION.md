# Milestone 3 Verification Checklist

## 1. Start the system

```bash
npm run dev
```

Expected:

```text
client -> http://localhost:5173
server -> http://localhost:5000
```

## 2. Confirm API

Open:

```text
http://localhost:5000/
```

Expected milestone label:

```json
"milestone": "3 - Storefront"
```

## 3. Ensure product data exists

If your real/test Atlas products already exist, keep them.

If the collection is empty:

```bash
npm run seed:product-engine
npm run seed:storefront-demo
```

## 4. Homepage

- category strip is loaded from `/api/categories`
- latest products are loaded from `/api/products`
- no product data is imported from `client/src/data/catalog.js`

## 5. Catalogue

Open `/products` and verify:

- category buttons reflect Atlas categories
- search triggers backend search
- STANDARD / BOTH / CUSTOM filters work
- sorting works
- empty state appears for unmatched filters
- pagination appears when required

## 6. Product detail

Open any product and verify:

- URL uses product slug/id
- name/category/price/MOQ come from API
- specification table comes from ProductSpecificationValue records
- direct-purchase products show Add to cart
- CUSTOM-only products show Request quote
- BOTH products support both paths
- bulk threshold copy appears when configured

## 7. Cart

- add a product
- navbar badge updates
- `/cart` shows product
- decrement cannot go below MOQ
- increment works
- remove works
- refresh the page: cart remains via localStorage

Checkout intentionally remains disabled until Milestone 6.

## 8. Dynamic custom form

Open `/quote`:

- category options come from Atlas
- choose a category
- common + category-specific specification definitions load from `/api/specifications`
- MEASUREMENT definitions show configured units
- SELECT definitions use allowed values
- required definitions become required HTML inputs

Submitting this screen is a preview only. Persisting quote records is Milestone 5.

## 9. Clean demo data

If you used the demo seed:

```bash
npm run cleanup:storefront-demo
```
