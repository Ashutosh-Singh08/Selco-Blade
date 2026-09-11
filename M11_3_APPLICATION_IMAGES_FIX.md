# M11.3 Application Image Management Fix

This patch makes the Application cover image a real, admin-managed storefront asset.

## What was fixed

1. **Admin → Catalogue → Applications** now has a dedicated Application Cover Image manager.
   - Upload image
   - Replace image
   - Remove image
   - Large preview
   - Application list thumbnails and `Image set / No image` status
2. For an **existing application**, replacing/removing the image is published immediately.
3. The public **Applications page** now actually renders `Application.imageUrl` instead of always showing abstract fallback artwork.
4. The **homepage** continues to use the same saved application image.
5. The **application detail page** now also uses the saved image as its hero background.
6. The earlier localhost media fix is included:
   - `/uploads` is proxied by Vite in development.
   - Express allows uploaded media to load cross-origin for older local URLs.

## Use it

Go to:

`Admin Console → Catalogue → Applications`

Select `Foam & Cushioning`, `Textile & Fabric`, etc. from the right-hand list, then use **Upload image / Replace image**.

Recommended image: landscape JPG/PNG/WEBP, ideally at least 1200 × 800 px.

The same image is then used on:

- Homepage application cards
- `/applications`
- `/applications/:slug`

## Upgrade notes

No database migration or new dependency is required.

Keep these from your current working project before replacing folders:

- `server/.env`
- `server/uploads/` (important for local-development uploads)

If an old local image URL exists in MongoDB but the physical file was lost during a previous ZIP replacement, upload that image again once.
