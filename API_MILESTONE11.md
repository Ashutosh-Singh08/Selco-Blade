# Selco Ecommerce — Milestone 11 Admin API

All M11 admin endpoints require the signed HTTP-only auth cookie. Role checks are server-side.

## Admin dashboard

### GET `/api/admin/dashboard`
Roles: `SALES`, `PRODUCTION`, `ACCOUNTS`, `SHIPPING`, `SUPER_ADMIN`.
Returns only dashboard metrics/recent records appropriate to the signed-in staff role.

## Catalog administration
Base: `/api/admin/catalog`  
Roles: `SALES`, `SUPER_ADMIN`.

- `GET /products?status=ALL&q=&category=&sellingMode=&page=&limit=`
- `GET /products/:identifier`
- `POST /products`
- `PATCH /products/:id`
- `DELETE /products/:id` — soft-deactivates the product
- `GET /categories?status=ALL`
- `POST /categories`
- `PATCH /categories/:id`
- `GET /specifications?status=ALL&scope=&category=`
- `POST /specifications`
- `PATCH /specifications/:id`

Public `/api/products`, `/api/categories`, and `/api/specifications` remain read-only. Historical orders/invoices are never rewritten when catalog records are changed.

## Customers
Roles: `SALES`, `SUPER_ADMIN`.

- `GET /api/admin/customers?q=&status=&accountType=&page=&limit=`
- `GET /api/admin/customers/:id`
- `PATCH /api/admin/customers/:id`

Customer detail includes recent orders, quotes, and invoice references. Customer accounts are disabled/enabled with status rather than deleted.

## Staff
Role: `SUPER_ADMIN`.

- `GET /api/admin/staff`
- `PATCH /api/admin/staff/:id`

Supported staff roles remain: `SALES`, `PRODUCTION`, `ACCOUNTS`, `SHIPPING`, `SUPER_ADMIN`.

## Core settings
Role: `SUPER_ADMIN`.

- `GET /api/admin/settings`
- `PATCH /api/admin/settings/commerce`
- `POST /api/admin/settings/shipping-rules`
- `PATCH /api/admin/settings/shipping-rules/:id`

Commerce settings manage the existing `commerce` setting: seller state, GST rate, GST-on-shipping, currency. Shipping rules continue using the existing `ShippingRule` engine.

Invoice-specific settings remain at `/api/admin/invoices/settings` under the Accounts/Super Admin invoice desk.

## Offers registry
Roles: `SALES`, `SUPER_ADMIN`.

- `GET /api/admin/offers?status=ALL&q=`
- `POST /api/admin/offers`
- `PATCH /api/admin/offers/:id`

M11 intentionally stores/schedules offer records only. It does **not** apply discounts to checkout because Selco's exact promotion rules have not been confirmed. This avoids inventing pricing behavior.

## Audit log
Role: `SUPER_ADMIN`.

- `GET /api/admin/audit?q=&entityType=&actorRole=&action=&page=&limit=`

Audit records include actor, action, entity, timestamp and—where available—old/new values and notes. M11 logs catalog changes, customer/staff changes, settings, offers and important existing business operations such as order verification, quote actions, refunds, manufacturing updates, shipping changes and invoice finalization/cancellation.

## Existing operational desks
Existing role-protected APIs remain unchanged:

- Quotes: `/api/admin/quotes`
- Orders: `/api/admin/orders`
- Payments/refunds: `/api/admin/payments`
- Manufacturing: `/api/admin/manufacturing`
- Shipping: `/api/admin/shipping`
- Invoices: `/api/admin/invoices`
