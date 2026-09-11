# Selco — Milestone 11.3 API Notes

## Public homepage

### `GET /api/homepage`
Returns the current homepage hero/content settings. Creates the default singleton document if none exists yet.

## Admin homepage

Requires `SALES` or `SUPER_ADMIN`.

### `GET /api/admin/homepage`
Returns editable homepage settings.

### `PATCH /api/admin/homepage`
Accepts any of:

```json
{
  "eyebrow": "INDUSTRIAL CUTTING SOLUTIONS",
  "headline": "Precision blades.",
  "highlightedHeadline": "Built to perform.",
  "description": "...",
  "primaryCta": { "label": "Explore products", "link": "/products" },
  "secondaryCta": { "label": "Request custom blade", "link": "/quote" },
  "heroVideo": { "url": "...", "publicId": "...", "resourceType": "video" },
  "heroPoster": { "url": "...", "publicId": "...", "resourceType": "image" },
  "videoEnabled": true,
  "featuredProductLimit": 3,
  "applicationLimit": 6
}
```

Writes `HOMEPAGE_SETTINGS_UPDATED` to audit logs.

## Admin media

Requires `SALES` or `SUPER_ADMIN`.

### `POST /api/admin/media/upload`
`multipart/form-data`:

- `file`: uploaded file
- `kind`: one of `product-image`, `application-image`, `hero-poster`, `hero-video`

Returns:

```json
{
  "success": true,
  "data": {
    "url": "https://...",
    "publicId": "...",
    "resourceType": "image",
    "bytes": 12345,
    "format": "webp",
    "storage": "CLOUDINARY"
  }
}
```

In non-production environments without Cloudinary configuration, `storage` is `LOCAL_DEVELOPMENT` and the backend serves the uploaded file through `/uploads/...`.

### `DELETE /api/admin/media`

```json
{
  "publicId": "selco/products/...",
  "resourceType": "image"
}
```

Deletes the physical asset. The M11.3 product form removes image references when saving; physical cleanup can be used explicitly where needed.

## Product media data

Existing Product `images[]` is now actively used by the Admin UI:

```json
[
  {
    "url": "...",
    "publicId": "...",
    "alt": "Band Knife Blade",
    "isPrimary": true,
    "sortOrder": 0
  }
]
```

Only one image may be primary. The existing Product model validation continues enforcing this.
