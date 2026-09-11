# Milestone 7 API — Payments, Refunds & Reconciliation

All customer endpoints require the Selco HTTP-only auth cookie.

## Customer payment endpoints

### Get payment ledger for one owned order

```http
GET /api/payments/orders/:orderNumberOrId
```

Returns:

```text
order
attempts[]
payments[]
refunds[]
```

### Start payment attempt

```http
POST /api/payments/orders/:orderNumberOrId/attempts
Content-Type: application/json

{
  "clientRequestKey": "browser-generated-unique-key"
}
```

Creates a Razorpay Order and local `PaymentAttempt`. Returns only the public Razorpay key ID plus checkout details.

### Verify Standard Checkout callback

```http
POST /api/payments/orders/:orderNumberOrId/verify
Content-Type: application/json

{
  "razorpay_order_id": "order_...",
  "razorpay_payment_id": "pay_...",
  "razorpay_signature": "..."
}
```

The server:

1. matches the provider order to the owned Selco order,
2. verifies the HMAC signature,
3. fetches the payment from Razorpay,
4. validates amount + currency,
5. applies state only if trusted provider state warrants it.

### Reconcile payment

```http
POST /api/payments/orders/:orderNumberOrId/reconcile
```

Fetches payments for all Razorpay Orders associated with the Selco order and reconciles local attempts/payment state.

## Webhook

```http
POST /api/payments/webhook
X-Razorpay-Signature: ...
X-Razorpay-Event-Id: ...
Content-Type: application/json
```

This route consumes `express.raw()` before the global JSON parser.

Handled events:

```text
payment.authorized
payment.captured
payment.failed
order.paid (when a payment entity is supplied)
refund.created
refund.processed
refund.failed
```

Webhook IDs are persisted in `WebhookEvent` for idempotency.

## Accounts/Super Admin endpoints

Required role:

```text
ACCOUNTS or SUPER_ADMIN
```

### List payment orders

```http
GET /api/admin/payments?q=&paymentStatus=
```

### Payment ledger for an order

```http
GET /api/admin/payments/orders/:orderNumberOrId
```

### Force server reconciliation

```http
POST /api/admin/payments/orders/:orderNumberOrId/reconcile
```

### Create full/partial refund

```http
POST /api/admin/payments/orders/:orderNumberOrId/refunds
Content-Type: application/json

{
  "paymentId": "LOCAL_PAYMENT_OBJECT_ID",
  "amount": 500,
  "reason": "Approved cancellation"
}
```

`amount` is INR for the Selco admin API and is converted to paise before calling Razorpay. Omit `amount` to refund the remaining refundable balance.

### Reconcile one refund

```http
POST /api/admin/payments/refunds/:refundId/reconcile
```

### Retry ambiguous/failed refund with the SAME provider idempotency key

```http
POST /api/admin/payments/refunds/:refundId/retry
```

## Collections

```text
PaymentAttempt -> paymentattempts
Payment        -> payments
Refund         -> refunds
WebhookEvent   -> webhookevents
```

## Payment safety rules

- frontend success is not authoritative
- key secret never reaches React
- webhook secret never reaches React
- captured state is required before marking order PAID
- payment/order/manufacturing/shipping states remain separate
- duplicate captured payments are recorded and flagged, not silently ignored
- refunds are their own records
- refund API retries use a stable idempotency key
- accepted custom-quote payment terms remain unimplemented until Selco confirms the custom-order payment policy
