# Milestone 5 Verification — Quotations

Use this after your M1–M4 application is already running against MongoDB Atlas.

## A. Customer custom quote

1. Start the app: `npm run dev`.
2. Log in as a normal customer.
3. Open `/quote` or open the demo CUSTOM/BOTH product and choose Request Custom Quote.
4. Confirm the Category dropdown and technical fields are still database-driven.
5. Enter quantity/contact/application details and submit.
6. Success page should show a quote number such as `SEL-Q-20260906-ABC123`.
7. Open Account → Quotations.
8. Open the new quote.
9. Atlas should now contain `quotes` and `quoteitems`.
10. The quote should start as `QUOTE_REQUESTED`.

## B. Bulk price request

1. Open the demo STANDARD or BOTH product.
2. Choose the better-price / bulk pricing path.
3. The quote page should show Bulk pricing and lock the listed product specification inputs.
4. Submit.
5. In Atlas, the new quote should have `requestType: BULK_PRICE`.
6. Its QuoteItem should contain a snapshot of the listed product specifications.

## C. Create staff access

Register a normal account, e.g. `sales@test.com`, then run:

```bash
npm run promote:staff -- --email=sales@test.com --role=SALES
```

Refresh/sign in again. `Quote Desk` should now appear.

A normal CUSTOMER trying `/admin/quotes` should be redirected by the frontend, and the backend should return 403 for direct admin API calls.

## D. Staff review and quote sending

1. Sign in as the SALES account.
2. Open Quote Desk.
3. Select a `Requested` quote.
4. Click **Mark under review**.
5. Status becomes `UNDER_REVIEW`.
6. Enter a quoted amount, future validity date/time and optional pricing note.
7. Click **Send quotation**.
8. Status becomes `QUOTE_SENT`.
9. `commercial.amount`, `validUntil`, `sentAt` and status history should be present in Atlas.

## E. Customer acceptance

1. Sign out of staff and log back in as the customer who created the request.
2. Account → Quotations → open the quote.
3. Price and validity should be visible.
4. Click **Accept quotation**.
5. Confirm the warning.
6. Status becomes `CUSTOMER_ACCEPTED`.
7. Atlas should contain `acceptedAt` and `lockedAt`.
8. The staff Quote Desk should show the quote as locked and no longer allow commercial edits.

This verifies the rule that accepted quotes cannot be silently modified.

## F. Decline / cancel paths

- `QUOTE_REQUESTED` / `UNDER_REVIEW`: customer can Cancel Request.
- `QUOTE_SENT`: customer can Decline.
- staff can decline a request before it is accepted.
- terminal records remain stored as historical records.

## G. Expiry

Fast manual test:

1. Send a quote with a future validity time.
2. In Atlas temporarily edit that quote's `validUntil` to a time in the past while leaving status `QUOTE_SENT`.
3. Refresh the customer quotation page or Quote Desk.
4. The API should convert it to `EXPIRED`, set `expiredAt` / `lockedAt`, and add status history.
5. It cannot be accepted afterward.

## H. Regression checks

Confirm earlier milestones still work:

- catalogue/products load from Atlas
- STANDARD cart works
- guest/account cart isolation still works
- registration/login/logout work
- customer addresses work
- dynamic category/specification forms still work

## Expected quote state machine

```text
QUOTE_REQUESTED
   ├─→ UNDER_REVIEW ─→ QUOTE_SENT ─→ CUSTOMER_ACCEPTED
   │                     ├─→ DECLINED
   │                     └─→ EXPIRED
   ├─→ CANCELLED
   └─→ DECLINED
```

`CUSTOMER_ACCEPTED`, `DECLINED`, `EXPIRED`, and `CANCELLED` are locked terminal records in Milestone 5.
