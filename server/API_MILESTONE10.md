# Milestone 10 API — Billing & Invoices

All admin invoice routes require an authenticated user with `ACCOUNTS` or `SUPER_ADMIN`.

## Customer invoice API

### GET `/api/invoices/my`
List invoices belonging to the signed-in customer.

### GET `/api/invoices/my/order/:orderIdentifier`
Fetch the online invoice linked to one of the signed-in customer's orders. If a paid online order predates M10 and is missing its invoice, the server can create it from the immutable order/payment snapshot.

### GET `/api/invoices/my/:identifier`
Fetch one customer-owned invoice by invoice number or id.

### GET `/api/invoices/my/:identifier/pdf`
Return the server-rendered PDF for the customer-owned invoice.

## Admin invoice settings

### GET `/api/admin/invoices/settings`
Read saved Selco invoice defaults.

### PATCH `/api/admin/invoices/settings`
Update saved defaults such as company identity, GSTIN, Udyam number, website/email, phone numbers, bank details, terms, GST rate, payment term and invoice prefixes.

Finalized invoices remain unchanged because company/tax/terms data is snapshotted into the invoice.

## Saved offline billing customers

### GET `/api/admin/invoices/customers?q=`
Search reusable offline billing customers.

### POST `/api/admin/invoices/customers`
Create a saved billing customer.

### PATCH `/api/admin/invoices/customers/:id`
Update a saved billing customer.

## Invoice Desk

### GET `/api/admin/invoices`
Supports filters such as `q`, `status`, `source`, `documentType`, `page`, and `limit`.

### GET `/api/admin/invoices/:identifier`
Fetch one invoice.

### GET `/api/admin/invoices/:identifier/pdf`
Preview/download the server-rendered PDF.

### POST `/api/admin/invoices/manual`
Create a manual invoice draft for an offline/phone/WhatsApp customer.

Important fields include:
- `documentType`: `TAX_INVOICE` or `PROFORMA_INVOICE`
- customer snapshot
- line items (`description`, `detail`, `hsnSac`, `quantity`, `unit`, `rate`)
- optional order/challan/LR/transporter/vehicle fields
- GST rate, discount and shipping charge
- payment term and due date

### PATCH `/api/admin/invoices/:id/manual`
Edit a manual invoice while it is still a draft.

### POST `/api/admin/invoices/:id/finalize`
Assign the invoice number and lock the historical financial/company/customer snapshot.

### POST `/api/admin/invoices/:id/cancel`
Cancel a finalized invoice while retaining its historical record.

## Online invoice generation

M10 uses `PAYMENT_CAPTURED` as the online invoice trigger. A captured/paid online order creates a finalized tax invoice from the order, customer, item, GST and payment snapshots. Reconciliation/sync is idempotent and does not create duplicate invoices for the same order.

## Migration / backfill

From the repository root:

```bash
npm run sync:invoices
```

This scans existing paid orders and creates missing online invoices without duplicating invoices that already exist.

## Collections added

- `invoices`
- `invoicecounters`
- `invoicesettings`
- `billingcustomers`
