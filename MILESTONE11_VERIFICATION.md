# Milestone 11 Verification Guide

## 1. Upgrade
Keep your existing `server/.env` from M10. M11 adds no environment variables.

Replace the M10 project source with the M11 package, then run:

```bash
npm install
npm run dev
```

M11 contains the final M10 invoice PDF alignment fix as well.

## 2. Create a Super Admin
Register a test user, then from the project root:

```bash
npm run promote:staff -- --email=admin@test.com --role=SUPER_ADMIN
```

Sign out and back in so the current session sees the new role.

Open:

```text
http://localhost:5173/admin
```

Expected: a dark `SELCO CONTROL / Admin Console` navigation strip and the role-aware dashboard.

## 3. Dashboard
As `SUPER_ADMIN`, verify cards for customers, products, open quotes/orders, paid value, refunds, production, shipping and invoices. Recent orders/quotes/audit activity should appear when data exists.

The other roles intentionally receive only metrics relevant to their role.

## 4. Catalog
Open `Admin Console → Catalog`.

### Product test
Create a temporary product using an existing active category. For STANDARD/BOTH products enter a listed price and MOQ. Fill any required dynamic specifications. Verify it appears on the public `/products` page.

Edit the price. Save again. Open `Audit` and confirm a `PRODUCT_PRICE_CHANGED` event exists.

Deactivate the test product. It must disappear from the normal public catalogue while historical order/invoice snapshots remain intact.

### Category test
Create a temporary category, edit its description/sort order, then set it INACTIVE.

### Specification test
Create a COMMON or CATEGORY specification. If it has already been used by a product, structural fields (key/scope/category/type/unit) are protected; non-structural fields such as display name, required/status/sort order can still be managed where valid.

## 5. Public catalog write protection
While not signed in as staff, a write request to the old public endpoints such as `POST /api/products` should no longer create data. M11 moves catalog mutations under `/api/admin/catalog/*` with server-side SALES/SUPER_ADMIN authorization.

## 6. Customers
Open `Admin Console → Customers` as SALES or SUPER_ADMIN.

- search by name/email/company/GSTIN
- filter account type/status
- select a customer
- confirm recent orders and quotes appear
- disable a test customer, then enable them again

A disabled customer should be rejected by the existing authentication middleware on later authenticated requests.

## 7. Settings
Open `Admin Console → Settings` as SUPER_ADMIN.

Verify the existing checkout configuration appears:

- seller state
- GST rate
- GST on shipping
- currency
- shipping rules

Change only a safe test value, save, refresh, and verify persistence. Restore the real approved value afterward.

Create/edit a test shipping rule. Do not invent live shipping/GST values for production.

## 8. Staff roles
Still under Settings, verify staff accounts show role and status selectors.

Test separate accounts for:

```text
SALES       → Catalog / Quotes / Orders / Customers / Offers
PRODUCTION  → Manufacturing
ACCOUNTS    → Payments / Invoices
SHIPPING    → Shipping
SUPER_ADMIN → Full console
```

Sign out/in after role changes.

## 9. Offers
Open `Admin Console → Offers` as SALES or SUPER_ADMIN.

Create a draft campaign record with a name/code and optional start/end dates. Verify it can be edited and that the action appears in Audit.

Important: M11 does not apply the offer to checkout totals. Promotion/discount rules are deliberately deferred until Selco confirms them.

## 10. Audit log
Open `Admin Console → Audit` as SUPER_ADMIN.

Perform several actions, then verify corresponding records appear, for example:

- product create/update/deactivate
- customer update
- commerce/shipping setting update
- quote moved/sent/declined
- order verification/cancellation decision
- refund initiated
- manufacturing stage/production/QC update
- shipment create/status update
- invoice finalized/cancelled/settings update
- offer create/update

Filters should work by entity type, role and search text.

## 11. Existing desks regression
Quickly open and use the existing:

```text
/admin/quotes
/admin/orders
/admin/payments
/admin/manufacturing
/admin/shipping
/admin/invoices
```

The new Admin Console wraps these pages without changing their business workflows.

## 12. Automated regression suite
From project root:

```bash
npm test
```

The inherited M1–M10 rule suite contains 44 tests. In the packaged M11 source all 44 passed after the admin changes.

## 13. Expected new MongoDB collections
After using M11 features, Atlas should add:

```text
auditlogs
offers
```

Existing collections such as `settings` and `shippingrules` are reused rather than duplicated.
