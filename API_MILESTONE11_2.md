# Selco API — Milestone 11.2

Milestone 11.2 refines catalogue/admin UX and introduces first-class product applications.

## Public applications

- `GET /api/applications?status=ACTIVE`
  - Lists application groups with active linked-product counts.
- `GET /api/applications/:identifier`
  - Reads one active application by id or slug.

## Product filtering

- `GET /api/products?application=<slug-or-id>`
  - Filters active products by one linked application.
- Product responses now include `applications[]`.
- A product can belong to multiple applications.

## Admin catalogue

Requires `SALES` or `SUPER_ADMIN`.

### Product status

- `PATCH /api/admin/catalog/products/:id/status`
  - Body: `{ "status": "ACTIVE" }` or `{ "status": "INACTIVE" }`
  - Used by the explicit Activate / Deactivate actions in the catalogue UI.

### Applications

- `GET /api/admin/catalog/applications?status=ALL`
- `POST /api/admin/catalog/applications`
- `PATCH /api/admin/catalog/applications/:id`

Application fields:
- `name`
- `shortDescription`
- `description`
- `imageUrl`
- `sortOrder`
- `status`

### Product create/update

Product payloads accept:

```json
{
  "applicationIds": ["<application-id-1>", "<application-id-2>"]
}
```

All selected applications must exist and be active at save time.

## Migration

Run once after upgrading from M11.1:

```bash
npm run sync:applications
```

The migration:
- ensures the six existing Selco storefront application groups exist,
- maps recognizable legacy single `Application` specification values to product application relationships,
- keeps the legacy dynamic `Application` specification available for custom quote requirement forms,
- hides that legacy field from product technical-spec rendering/admin product assignment so it does not conflict with the new multi-application model.
