# M12.1 Verification — Seller Confirmation / Manual Payment Flow

This patch makes Selco's launch checkout **gateway-free**. Razorpay code is retained only for future reactivation and is not mounted when `PAYMENT_FLOW=manual_confirmation`.

## 0. Upgrade safely

Preserve your current:

```text
server/.env
server/uploads/   (only if any local-development media is still used)
```

The latest confirmed invoice-header renderer is included in this package.

In `server/.env`, either add this explicitly or rely on the default:

```env
PAYMENT_FLOW=manual_confirmation
```

For local email testing:

```env
EMAIL_PROVIDER=console
```

Restart after changing environment variables.

## 1. Configure seller order email

As `SUPER_ADMIN` open:

```text
Admin → Staff & Settings → Commerce settings
```

Set **New order notification email** and Save.

With `EMAIL_PROVIDER=console`, emails are printed in the backend terminal instead of actually being sent. Once Resend is configured later, the same order notification goes to the real seller inbox.

## 2. Place a customer order

As a CUSTOMER:

```text
Product → Add to cart → Checkout → Place order
```

There must be **no Razorpay button / online payment request**.

Expected order state immediately after placement:

```text
Order             Awaiting seller confirmation
Payment           Payment pending
Manufacturing     Not started
Shipping          Not ready
```

The customer order page should state that Selco will contact them and that production will not begin until Selco confirms the order.

## 3. Verify seller notification

In console email mode, the backend terminal should print a `NEW ORDER` email containing:

- order number
- customer/company name
- customer phone and email
- GSTIN where present
- products, quantities, rates and total
- billing and shipping addresses
- instruction to choose Payment Received / Pay Later / Reject

The order's `sellerNotification` block records `CONSOLE`, `SENT`, `FAILED`, or `SKIPPED`.

If delivery failed or you want another copy, use **Resend order email** from the Order Confirmation Desk. Email failure must not delete/fail an otherwise valid order.

## 4. Seller confirms payment received

As SALES or SUPER_ADMIN:

```text
Admin → Orders → select the new order
```

Enter, as applicable:

```text
Payment method: UPI / Bank transfer / Cash / Other
Payment reference / UTR: optional
Amount received: must equal the order grand total for full payment
Internal note: optional
```

Choose:

```text
Confirm — payment received
```

Expected:

```text
order.status                 CONFIRMED
paymentStatus                PAID
sellerConfirmation.status    CONFIRMED
sellerConfirmation.decision  PAYMENT_RECEIVED
paymentTerms.mode            PREPAID
manufacturingStatus          NOT_STARTED (then job workflow can begin)
```

A manufacturing job should become available to Production. If the order crossed the configured large-order threshold, that flag is considered during the same seller review and is approved by the seller confirmation.

A finalized online tax invoice should be created automatically with the recorded offline payment term/method/reference.

## 5. Seller approves Pay Later

Create another fresh order and choose:

```text
Confirm — pay later
```

Optionally set a due date.

Expected:

```text
order.status                 CONFIRMED
paymentStatus                PENDING
sellerConfirmation.status    CONFIRMED
sellerConfirmation.decision  PAY_LATER
paymentTerms.mode            PAY_LATER
manufacturingStatus          NOT_STARTED
```

**Important:** payment remains `PENDING` internally because no money has been received. The customer-facing UI displays **Pay later**.

Production must still be allowed because Selco explicitly approved the pay-later terms.

A finalized invoice should be generated with `Payment Term: Pay later` (and due date when supplied).

## 6. Record Pay Later payment later

Open the same confirmed Pay Later order later.

The Order Desk should show:

```text
Mark payment received
```

Record method/reference and confirm payment.

Expected:

```text
paymentStatus     PAID
paymentTerms.mode PAY_LATER   (historical commercial term remains pay-later)
paymentTerms.paidAt set
```

The already-finalized invoice is **not regenerated or silently rewritten**.

## 7. Reject a new order

Create another fresh order and select:

```text
Reject order
```

Expected:

```text
order.status                 CANCELLED
sellerConfirmation.status    REJECTED
sellerConfirmation.decision  REJECTED
manufacturingStatus          CANCELLED
```

No manufacturing job may start for the rejected order.

## 8. Production lock test

Before seller confirmation, Production must not be able to start the order.

After either:

```text
CONFIRMED + PAID
```

or:

```text
CONFIRMED + PAY_LATER
```

Production may proceed through the normal M8 workflow.

## 9. Admin/UI checks

Confirm:

- Admin sidebar has **Invoices**, but no active **Payments** desk for the launch flow.
- `/admin/payments` is not registered in the React app.
- backend `/api/payments` and `/api/admin/payments` are not mounted in manual-confirmation mode.
- dashboard priority shows new orders awaiting seller confirmation.
- dashboard can show outstanding Pay Later orders.
- Admin Settings shows `Payment: Seller confirmation`.

Razorpay source files intentionally remain in the repository for a future `PAYMENT_FLOW=razorpay` reactivation.

## 10. Cancellation behavior

- A customer can cancel an unconfirmed/unpaid order immediately.
- A confirmed Pay Later order requires seller review but no refund if no payment has been received.
- A recorded-paid order may require an **offline refund follow-up** when cancelled. The old Razorpay refund desk is not used in the active launch flow.

## 11. Automated checks

Run:

```bash
npm test
npm run build
```

Also verify server syntax / local browser flow. The seller confirmation rules have unit tests for production authorization and cancellation behavior.
