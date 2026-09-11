# Milestone 10 Verification — Billing, PDF Invoices & UI Consistency

## 1. Upgrade

Keep your real `server/.env` from M9. Replace the M9 source with this package's `client/src/`, `server/src/`, root `package.json`, and `server/package.json`.

Then run:

```bash
npm install
npm run dev
```

No new environment variables are required.

## 2. Promote an Accounts test user

```bash
npm run promote:staff -- --email=accounts@test.com --role=ACCOUNTS
```

Sign out/in, then open:

```text
http://localhost:5173/admin/invoices
```

You should see the **Billing & Invoice Desk**.

## 3. Invoice Settings test

Open **Invoice settings** and verify that saved defaults are prefilled, including:
- Selco Blade Industries
- GSTIN
- `UDYAM-DL-10-0030955`
- address and phone numbers
- website/email placeholders
- SBI bank details
- default GST 18%
- payment term
- invoice prefixes
- terms/jurisdiction/signatory text

Change one harmless value such as the placeholder website, save, refresh, and confirm it persists.

Important: old finalized invoices must not change after settings are edited.

## 4. Manual/offline invoice test

Open **New manual invoice**.

Create a draft with:
- customer/company name
- customer state
- optional GSTIN/address
- one or more items
- quantity/rate/HSN

Save the draft and preview the PDF.

Verify the PDF follows the supplied compact Selco invoice format and contains:
- website logo
- Selco identity/address/GSTIN/Udyam
- document heading
- invoice/order/payment/transport fields
- billed-to / shipped-to areas
- item table
- GST split or IGST
- amount in words
- bank details
- terms
- certification/signature block

Finalize the draft. It should receive an invoice number such as:

```text
SEL-INV-2026-00001
```

or a proforma number such as:

```text
SEL-PI-2026-00001
```

After finalization, financial fields should no longer be editable.

## 5. GST tests

With Selco seller state saved as Delhi:

- Customer state = Delhi -> CGST + SGST
- Customer state != Delhi -> IGST

For ₹21,500 taxable at 18%, tax should be ₹3,870.

## 6. Saved customer test

While making a manual invoice, save the customer for reuse. Create another manual invoice and select the saved customer; their billing details should fill automatically rather than requiring re-entry.

## 7. Automatic online invoice test

Create a fresh STANDARD/BOTH online order and complete a successful Razorpay test payment.

After captured payment:
- order remains linked to the same payment/order flow
- an `ONLINE_ORDER` tax invoice should be created
- the invoice should be `FINALIZED`
- customer should be able to view/download it from their order/account flow
- running reconciliation again must not create a duplicate invoice

For old M9 paid orders, run:

```bash
npm run sync:invoices
```

and verify only missing invoices are created.

## 8. Invoice history test

In Invoice Desk, verify search/filtering and PDF download across:
- online vs manual
- tax invoice vs proforma
- draft vs finalized vs cancelled

Cancel a finalized test invoice with a reason and verify it remains in history as `CANCELLED` rather than being deleted.

## 9. UI consistency pass

Check customer and admin screens for consistent:
- button heights/variants
- input/select/textarea borders
- focus states
- form labels and spacing
- disabled states
- admin form/card spacing

The existing restrained scroll/hover motion from M8 remains intact.

## 10. Automated backend verification

```bash
npm test
```

Expected for this package: **44 passing tests**.
