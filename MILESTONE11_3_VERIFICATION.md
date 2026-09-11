# Selco Blade Industries — Milestone 11.3 Verification

M11.3 adds admin product-image uploads, product galleries, editable homepage hero media/content, a calmer video-led homepage, and application imagery upload.

## 1. Upgrade

Keep your existing `server/.env`, then replace the M11.2 source with this package.

```bash
npm install
npm run dev
```

Local development can upload media without Cloudinary. When Cloudinary variables are absent and `NODE_ENV` is not `production`, files are stored under `server/uploads/` and served by the backend.

For production, configure Cloudinary in `server/.env`:

```env
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

Never expose `CLOUDINARY_API_SECRET` to the frontend.

## 2. Product-image upload

Sign in as `SALES` or `SUPER_ADMIN` and open:

```text
/admin/catalog
```

Create or edit a product. Under **Product media**:

1. Select one or multiple JPG/PNG/WEBP files.
2. Confirm previews appear.
3. Choose **Primary** on the desired cover image.
4. Change image order with the arrow controls.
5. Add/edit alt text.
6. Remove an image if required.
7. Save the product.

Expected:

- Product list/storefront card uses the primary image.
- Product detail page shows the selected primary image.
- If there are 2+ images, thumbnails appear below the main product image.
- Clicking a thumbnail changes the main product image.
- A product with zero uploaded images still uses the Selco blade fallback visual.

Limits:

- Product/poster images: JPG, PNG, WEBP; max 10 MB each.
- Hero video: MP4, WebM, MOV; max 35 MB.

## 3. Application imagery

In `/admin/catalog` → **Applications**:

1. Create/edit an application.
2. Upload an image.
3. Save.
4. Open `/applications` and the homepage.

Expected: the uploaded application image is used by the public visual card. If no image exists, the designed industrial fallback remains.

## 4. Homepage settings

Open:

```text
/admin/homepage
```

Verify the form contains:

- eyebrow
- headline
- highlighted headline
- description
- primary CTA label/link
- secondary CTA label/link
- hero video upload
- hero poster upload
- video enable/disable
- featured product count
- application count

Change a harmless text value and save. Refresh `/admin/homepage`; the setting should persist.

## 5. Hero video

Upload a short muted factory/cutting video and a poster image. Save homepage settings, then open `/`.

Expected:

- desktop hero fills the opening viewport area
- video autoplays muted and loops
- poster is available while video loads
- text remains readable over the media
- buttons remain usable
- if video is disabled, the poster/fallback is shown
- when the operating system/browser has `prefers-reduced-motion: reduce`, the poster/fallback is shown instead of autoplay video

## 6. Homepage clutter check

The redesigned homepage should read in this order:

1. video-led hero
2. compact product-family band
3. visual application section
4. selected/featured products
5. manufacturing/quality section
6. custom requirement CTA
7. footer

The old large buying-path cards and technical custom-spec preview are intentionally removed from the homepage. Their actual functionality remains available through Products and Quote.

## 7. Responsive check

Test roughly at desktop, tablet and mobile widths.

Expected:

- hero text scales without clipping
- CTA buttons wrap cleanly
- application cards go from 3 columns → 2 → 1
- product media manager goes from 3 columns → 2 → 1
- homepage admin preview moves below the form on narrower screens
- product gallery thumbnails remain tappable

## 8. Regression checks

Verify the existing core flows still work:

```text
customer register/login
cart isolation
quote request
checkout/order creation
Razorpay test payment
manufacturing desk
shipping desk
invoice PDF
admin dashboard/catalog
product activation/deactivation
multi-application product assignment
```

Then run locally:

```bash
npm test
npm run build
```

The package source has already been syntax/JSX parsed, but dependency installation timed out in the packaging environment, so the full npm test/build must be run on your machine.

## 9. Production note

The local `server/uploads/` fallback is development-only. Before deployment, configure Cloudinary. Production intentionally refuses local media uploads when Cloudinary credentials are missing, because ephemeral server disks are not reliable product media storage.
