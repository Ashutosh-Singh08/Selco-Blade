# Milestone 6 API — Orders & Checkout

All customer checkout/order routes require authentication.

## Checkout preview

`POST /api/orders/checkout/preview`

```json
{
  "shippingAddressId": "...",
  "billingAddressId": "..."
}
```

The backend revalidates active product status, direct-purchase mode, price snapshot, product update snapshot, MOQ, shipping rules and GST before returning totals.

## Create order

`POST /api/orders`

```json
{
  "checkoutToken": "browser-generated-idempotency-token",
  "shippingAddressId": "...",
  "billingAddressId": "..."
}
```

The checkout token prevents accidental duplicate order creation on retries/double submits.

## Customer orders

- `GET /api/orders/my`
- `GET /api/orders/my/:identifier`
- `POST /api/orders/my/:identifier/cancel`

Cancellation body:

```json
{ "reason": "Customer reason" }
```

## Cart review

`POST /api/cart/accept-prices`

Acknowledges the current product price/update snapshot after the UI has shown the customer a change.

## Admin Order Desk

SALES / SUPER_ADMIN only:

- `GET /api/admin/orders`
- `GET /api/admin/orders/:identifier`
- `PATCH /api/admin/orders/:id/verification`
- `PATCH /api/admin/orders/:id/cancellation`

Verification:

```json
{ "action": "APPROVE", "note": "Capacity and material verified." }
```

Actions: `APPROVE`, `HOLD`, `REJECT`.

Cancellation resolution:

```json
{ "decision": "APPROVE", "note": "Approved after production review." }
```

Decisions: `APPROVE`, `REJECT`.

## Checkout configuration

Checkout requires a `settings` commerce record and active `shippingrules`.

Use the included configuration script rather than hard-coding business values:

```bash
npm run configure:checkout -- --seller-state="STATE" --shipping=250 --gst-on-shipping=false
```

## Development-only payment transition

Until Milestone 7, a non-production script exists only to verify the large-order state machine:

```bash
npm run simulate:payment-success -- --order=SEL-O-...
```

It is disabled when `NODE_ENV=production`.
