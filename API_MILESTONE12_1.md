# API Notes — M12.1 Seller Confirmation / Manual Payment

## Active launch payment mode

```env
PAYMENT_FLOW=manual_confirmation
```

When active, Razorpay customer/admin/webhook routes are not mounted. The Razorpay implementation remains in source for future reactivation.

## Customer order creation

Existing endpoint:

```http
POST /api/orders
```

Creates a valid checkout order with:

```text
status = PENDING
paymentStatus = PENDING
sellerConfirmation.status = PENDING
paymentTerms.mode = UNDECIDED
manufacturingStatus = NOT_STARTED
```

After order persistence, the backend attempts the seller email notification. Notification failure does not roll back the order.

## Sales/Super Admin order decision

```http
PATCH /api/admin/orders/:id/decision
```

Roles:

```text
SALES
SUPER_ADMIN
```

### Payment received

```json
{
  "action": "PAYMENT_RECEIVED",
  "method": "UPI",
  "reference": "optional UTR/reference",
  "paidAmount": 25370,
  "note": "optional internal note"
}
```

`method` supports:

```text
UPI
BANK_TRANSFER
CASH
OTHER
```

For a full-payment decision, `paidAmount` must match the order grand total.

### Pay later

```json
{
  "action": "PAY_LATER",
  "dueDate": "2026-09-30",
  "note": "optional internal note"
}
```

`dueDate` is optional.

### Reject

```json
{
  "action": "REJECT",
  "note": "reason / internal note"
}
```

## Resend seller notification

```http
POST /api/admin/orders/:id/resend-notification
```

Uses the configured `commerce.orderNotificationEmail` or `ORDER_NOTIFICATION_EMAIL` fallback.

## Order query filters

`GET /api/admin/orders` additionally accepts:

```text
confirmation=PENDING|CONFIRMED|REJECTED
paymentTerms=UNDECIDED|PREPAID|PAY_LATER
```

Existing status/cancellation/search filters remain.

## Production authorization

Manufacturing is authorized when:

```text
order.status = CONFIRMED
AND
(
  paymentStatus = PAID
  OR
  sellerConfirmation.status = CONFIRMED AND paymentTerms.mode = PAY_LATER
)
```

An order merely being created never authorizes production.

## Invoice behavior

Automatic online invoice eligibility is now:

```text
CONFIRMED + PAID
OR
CONFIRMED + PAY_LATER
```

The invoice snapshots the payment terms at finalization. Later receipt of a Pay Later payment does not rewrite an existing finalized invoice.
