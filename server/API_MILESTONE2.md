# Milestone 2 — Product Engine API

Base URL in development: `http://localhost:5001`

## 1. Seed the approved Product Engine foundation

```bash
npm run seed:product-engine
```

This creates only:

- `Bandknife Blades` category
- common specification definitions: Material, Quality / Grade, Brand, Application
- Bandknife definitions: Length, Width, Thickness, TPI, Joint Type, Edge Type

It deliberately does **not** invent product prices, MOQ values, commercial thresholds, or actual SKUs.

## 2. Categories

### List active categories

`GET /api/categories`

### Include inactive categories

`GET /api/categories?status=ALL`

### Read category + applicable definitions

`GET /api/categories/bandknife-blades`

### Create category

`POST /api/categories`

```json
{
  "name": "Blade Hardware",
  "description": "Related blade hardware"
}
```

### Update category

`PATCH /api/categories/:id`

### Deactivate category

`DELETE /api/categories/:id`

Deactivation is soft; records are preserved.

---

## 3. Specification Definitions

### List all active definitions

`GET /api/specifications`

### List definitions applicable to Bandknife products

`GET /api/specifications?category=bandknife-blades`

This returns COMMON definitions plus CATEGORY definitions for Bandknife Blades.

### Create a common definition

`POST /api/specifications`

```json
{
  "name": "Application",
  "key": "application",
  "scope": "COMMON",
  "valueType": "TEXT",
  "required": false
}
```

### Create a category definition

```json
{
  "name": "Length",
  "key": "length",
  "scope": "CATEGORY",
  "categoryId": "<CATEGORY_ID>",
  "valueType": "MEASUREMENT",
  "unit": "mm",
  "required": true,
  "validation": {
    "min": 1
  }
}
```

Supported `valueType` values:

- `NUMBER`
- `TEXT`
- `SELECT`
- `BOOLEAN`
- `MEASUREMENT`

`SELECT` requires `allowedValues`.
`MEASUREMENT` requires a configured `unit`.

### Deactivate definition

`DELETE /api/specifications/:id`

Existing product values are preserved.

---

## 4. Products

### List active products

`GET /api/products`

Useful query parameters:

- `category=bandknife-blades`
- `sellingMode=STANDARD|CUSTOM|BOTH`
- `status=ACTIVE|INACTIVE|ALL`
- `q=<search>`
- `minPrice=1000`
- `maxPrice=5000`
- `page=1`
- `limit=20`
- `sort=newest|oldest|priceAsc|priceDesc|nameAsc`

### Get one product

`GET /api/products/:id-or-slug`

To fetch an inactive product:

`GET /api/products/:id-or-slug?includeInactive=true`

### Create product

Before creating a product, call:

`GET /api/specifications?category=bandknife-blades`

and copy the definition `_id` values you want to fill.

`POST /api/products`

```json
{
  "name": "Bandknife Blade — Local Test",
  "categoryId": "<CATEGORY_ID>",
  "sellingMode": "BOTH",
  "listedPrice": {
    "amount": 2500,
    "currency": "INR"
  },
  "moq": 5,
  "bulkPricing": {
    "quantityThresholds": [10, 25, 50],
    "orderValueThresholds": [100000]
  },
  "largeOrderVerification": {
    "quantityThreshold": 50,
    "orderValueThreshold": 100000
  },
  "images": [
    {
      "url": "https://example.com/blade.jpg",
      "alt": "Bandknife blade",
      "isPrimary": true
    }
  ],
  "specifications": [
    {
      "definitionId": "<LENGTH_DEFINITION_ID>",
      "value": {
        "amount": 5200,
        "unit": "mm"
      }
    },
    {
      "definitionId": "<WIDTH_DEFINITION_ID>",
      "value": {
        "amount": 30,
        "unit": "mm"
      }
    },
    {
      "definitionId": "<TPI_DEFINITION_ID>",
      "value": 10
    }
  ]
}
```

The values above are only an API testing example, not approved Selco catalogue data.

### Update product

`PATCH /api/products/:id`

You can update only the fields that changed. If you send `specifications`, the supplied array replaces the product's current specification-value set after validation.

If you change a product's category, the API requires the complete `specifications` array for the new category.

### Deactivate product

`DELETE /api/products/:id`

This changes the product to `INACTIVE`; it does not hard-delete the product.

### Development-only hard purge

`DELETE /api/products/:id/purge`

Disabled when `NODE_ENV=production`.

---

## 5. Validation rules already enforced on the backend

- Product category must exist and be active when creating products.
- `STANDARD` and `BOTH` products require a listed price.
- `CUSTOM` products may omit listed price.
- MOQ must be at least 1.
- Bulk quantity thresholds cannot be below MOQ.
- Only one product image may be primary.
- Product specification definitions must apply to the selected category.
- Required specification definitions are enforced.
- Duplicate specification definitions on one product are rejected.
- NUMBER/TEXT/SELECT/BOOLEAN/MEASUREMENT values are type-checked.
- SELECT values must be in the definition's allowed values.
- MEASUREMENT values use the configured unit; unit conversion is deliberately not guessed.
- Used specification definitions cannot silently change key/scope/category/type/unit.
- Product deletion is soft by default.

---

## 6. MongoDB collections after using Milestone 2

You should see collections similar to:

```text
categories
specificationdefinitions
products
productspecificationvalues
```

The exact collection casing/pluralization is controlled by Mongoose.
