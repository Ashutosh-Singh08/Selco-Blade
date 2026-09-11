# Milestone 7 Verification — Razorpay Payments

Use **Razorpay Test Mode only** for this checklist.

## 0. Prerequisites

M6 should already work:

- customer login
- saved address
- checkout configuration (`settings` + `shippingrules`)
- standard/both demo product
- order creation

Add to `server/.env`:

```env
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

Restart the server after editing `.env`.

## 1. Server sanity

Open:

```text
http://localhost:5000
```

Expected milestone text:

```text
7 - Razorpay payments, refunds & reconciliation
```

Then verify:

```text
http://localhost:5000/api/health
```

MongoDB should be connected.

## 2. Create a fresh unpaid order

As a customer:

1. add a STANDARD or BOTH product to cart,
2. checkout,
3. create the order,
4. arrive at `/orders/SEL-O-...`.

Expected:

```text
paymentStatus = PENDING
```

The order detail page should show **Pay securely with Razorpay**.

## 3. Successful test payment

Click **Pay securely with Razorpay** and complete a Razorpay Test Mode success flow.

Expected database effects:

```text
paymentattempts  -> at least 1 record
payments         -> 1 captured record
```

Expected order state:

Ordinary order:

```text
paymentStatus = PAID
status = CONFIRMED
manufacturingStatus = NOT_STARTED
```

Large order:

```text
paymentStatus = PAID
status = AWAITING_VERIFICATION
manualVerification.status = PENDING
manufacturingStatus = AWAITING_APPROVAL
```

Manufacturing must never start merely because Razorpay captured the payment.

## 4. Failed payment + retry

Create another fresh order and deliberately fail a Razorpay Test Mode payment.

Use **Check payment status** after failure.

Expected:

```text
PaymentAttempt.status = FAILED
Order.paymentStatus = FAILED
```

Click **Retry payment** and complete a success flow.

Expected:

```text
same Selco Order
multiple PaymentAttempt records
one captured Payment record
Order.paymentStatus = PAID
```

No duplicate Selco order should be created.

## 5. Browser callback is not trusted

The payment callback sends:

- `razorpay_payment_id`
- `razorpay_order_id`
- `razorpay_signature`

The backend verifies the HMAC signature and fetches the payment from Razorpay before changing the order to PAID.

A modified/invalid signature must return an error and must not fulfil the order.

## 6. Reconciliation

On any order with a Razorpay attempt, click **Check payment status**.

This endpoint fetches payments from Razorpay for the stored provider order(s) and recomputes Selco payment state.

This is the recovery path for cases such as:

```text
customer paid
browser/network failed before callback reached Selco
```

## 7. Webhook verification

Configure a public HTTPS Test Mode webhook URL:

```text
https://YOUR-PUBLIC-HOST/api/payments/webhook
```

Subscribe to:

- payment.authorized
- payment.captured
- payment.failed
- order.paid
- refund.created
- refund.processed
- refund.failed

Expected:

```text
webhookevents
```

contains event IDs/statuses.

Send/retry the same Razorpay webhook event. The same `x-razorpay-event-id` should not apply the business transition twice.

## 8. Out-of-order / late capture behavior

The implementation permits a PaymentAttempt to move:

```text
FAILED -> CAPTURED
```

when trusted Razorpay evidence later reports a capture. This is required because provider events can arrive late/out of order.

The order should become PAID only when the captured state is verified.

## 9. Payment Desk

Register a second test account, then:

```bash
npm run promote:staff -- --email=accounts@test.com --role=ACCOUNTS
```

Sign out/in and open:

```text
http://localhost:5173/admin/payments
```

Verify:

- order/payment search
- payment status filter
- payment attempt history
- captured payment records
- provider IDs
- reconciliation button
- refund controls

A CUSTOMER or SALES-only account must not be able to use Accounts APIs.

## 10. Partial refund

On a captured Test Mode payment, issue a partial refund from Payment Desk.

Example: if a payment is ₹2,500, refund ₹500.

Expected:

```text
refunds -> new record
Payment.status -> PARTIALLY_REFUNDED after processed confirmation
Order.paymentStatus -> PARTIALLY_REFUNDED
```

## 11. Full remaining refund

Issue another refund for the remaining refundable amount (leave amount blank to use remaining balance).

After Razorpay reports the refund processed:

```text
Payment.status = REFUNDED
Order.paymentStatus = REFUNDED
```

If the order had `cancellation.refundRequired=true`, a completed full refund clears that requirement.

## 12. Refund idempotency

Each Selco refund stores a stable Razorpay refund idempotency key.

If an API response is ambiguous or the refund needs retry, **Retry same idempotency key** resends the same provider request rather than creating a second refund accidentally.

## 13. Duplicate captured payment review

If more than one distinct captured Razorpay payment is ever detected for one Selco order:

- the second payment is recorded,
- it is marked `requiresReview=true`,
- the order state is not advanced a second time,
- Payment Desk displays the review reason.

Accounts can then refund the duplicate payment explicitly.

## M7 completion checklist

- [ ] Test key payment success
- [ ] Failed payment + retry
- [ ] Multiple attempts, one internal order
- [ ] Server signature verification
- [ ] API reconciliation
- [ ] Webhook raw-body signature validation
- [ ] Webhook idempotency
- [ ] Captured payment changes order state correctly
- [ ] Large order still awaits manual verification
- [ ] Accounts Payment Desk protected by role
- [ ] Partial refund
- [ ] Full refund
- [ ] Refund reconciliation
- [ ] Duplicate-payment review behavior
