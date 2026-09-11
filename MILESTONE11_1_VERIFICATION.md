# Milestone 11.1 — Admin UX & Staff Access Verification

M11.1 is a refinement of M11. It does not replace the existing quote/order/payment/manufacturing/shipping/invoice business workflows.

## 1. Upgrade
Keep your current `server/.env`.

Replace the M11 source with this package, then run:

```bash
npm install
npm run dev
```

No new environment variables are required.

## 2. Staff/customer separation
Use one normal CUSTOMER account and at least one staff account.

### CUSTOMER
Confirm the customer still sees:

- Request a Quote
- Cart
- Checkout
- Track Order
- customer Orders / Quotes / Invoices in Account

### STAFF
Sign in as SALES, PRODUCTION, ACCOUNTS, SHIPPING or SUPER_ADMIN.

Expected:

- public catalogue remains visible
- Cart icon is hidden
- Request a Quote CTA is hidden
- Track Order customer link is hidden
- Admin Console CTA is visible
- product detail shows `Staff catalogue view`
- direct `/cart` access shows a staff-only notice
- direct `/quote` access shows a staff-only notice
- direct customer checkout/order/quote-detail routes redirect to `/admin`

The backend also rejects staff access to customer transaction APIs (`/api/cart`, `/api/quotes`, `/api/orders`, customer `/api/payments`, customer `/api/invoices`) with HTTP 403.

## 3. Staff account page
Open the profile icon while signed in as staff.

Expected staff account tabs:

```text
Profile
Security
```

Customer Orders / Quotations / Invoices / Addresses must not appear for staff.

## 4. Admin console navigation
Open:

```text
http://localhost:5173/admin
```

Expected desktop layout: a left role-aware navigation grouped by workflow.

SUPER_ADMIN sees:

```text
Workspace
  Overview
Sales
  Orders
  Quotations
  Customers
Operations
  Manufacturing
  Shipping
Finance
  Payments
  Invoices
Catalogue
  Products & Specs
  Offers
System
  Staff & Settings
  Audit Logs
```

Other roles only see groups they can access.

Examples:

```text
PRODUCTION → Overview + Manufacturing
ACCOUNTS   → Overview + Payments + Invoices
SHIPPING   → Overview + Shipping
SALES      → Overview + Orders + Quotations + Customers + Catalogue + Offers
```

## 5. Dashboard clarity
The dashboard should start with `Needs attention`, followed by a smaller business snapshot and recent activity.

Confirm:

- the priority cards are role-specific
- zero-value priority queues are not shown as urgent cards
- quick links lead directly to the relevant desk
- the old business metrics are still available below the priority section

## 6. Global admin search
Use the search field at the top of the Admin Console.

Try at least two characters from a known record.

Depending on role, verify search can find relevant records such as:

- SALES: customers, orders, quotations, products
- PRODUCTION: manufacturing jobs
- ACCOUNTS: invoices and Razorpay payments
- SHIPPING: shipments / tracking numbers
- SUPER_ADMIN: all of the above

Selecting a result should open the relevant admin desk.

## 7. Typography/readability
Check several pages at desktop width:

```text
/admin
/admin/orders
/admin/quotes
/admin/manufacturing
/admin/payments
/admin/shipping
/admin/invoices
/admin/catalog
```

Confirm:

- body/admin text is visibly larger than M11
- form labels are readable without zooming
- inputs/selects/textareas use ~15px text
- table/list text no longer uses tiny 8–10px body copy
- buttons remain visually consistent
- mobile layout still collapses cleanly

## 8. Existing workflow regression
Quickly verify one action in each role you use:

- SALES: open an order / quotation
- PRODUCTION: open a manufacturing job
- ACCOUNTS: open a payment or invoice
- SHIPPING: open a shipment
- SUPER_ADMIN: open settings/audit

M11.1 should change navigation/readability, not business state machines.

## 9. Automated checks
Run:

```bash
npm test
```

The package keeps the inherited M1–M11 tests and adds staff/customer role-guard coverage.

## 10. Important design rule
Staff accounts intentionally cannot act as customer accounts. If Selco later wants Sales to create an order or quotation **on behalf of a customer**, that should be implemented as an explicit audited admin workflow rather than letting Sales use the customer's storefront cart.
