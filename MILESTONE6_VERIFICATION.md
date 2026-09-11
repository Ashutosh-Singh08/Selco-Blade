# Selco Blade Industries — Milestone 6 Verification

Milestone 6 adds real checkout/order creation, GST structure, configurable shipping, large-order verification state, order history/snapshots, and cancellation rules.

## 0. Keep your existing environment

Do not replace your working `server/.env`.

Make sure your server still points to the correct MongoDB Atlas database and uses port 5000 (or your chosen working port).

## 1. Configure checkout rules once

The project intentionally does not guess Selco's seller state or shipping price.

Run from the project root:

```bash
npm run configure:checkout -- --seller-state="YOUR ACTUAL SELCO GST STATE" --shipping=YOUR_PAID_SHIPPING_CHARGE --gst-on-shipping=false
```

Optional rules:

```bash
npm run configure:checkout -- --seller-state="YOUR ACTUAL SELCO GST STATE" --shipping=250 --gst-on-shipping=false --free-above=10000 --free-quantity=50
```

Use real Selco-approved values before production. `--gst=18` is optional because the current approved project requirement is 18%.

After this, Atlas should have:

- `settings`
- `shippingrules`

## 2. Start the app

```bash
npm run dev
```

Check:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Backend root should say `6 - Orders & checkout`

## 3. Customer checkout test

1. Sign in as a customer.
2. Make sure the account has at least one saved address.
3. Add a STANDARD or BOTH demo product to cart.
4. Open Cart.
5. Click **Proceed to checkout**.
6. Select shipping/billing addresses.
7. Confirm the page shows:
   - current backend subtotal
   - configured shipping
   - CGST + SGST for same-state shipping, or IGST for another state
   - final total
8. Click **Create order · Payment pending**.

You should land on `/orders/SEL-O-...`.

Atlas should now contain:

- `orders`
- `orderitems`

The account cart should be empty only after successful order creation.

## 4. Historical snapshot test

Open an order document and confirm it contains snapshots for:

- customer details
- shipping/billing addresses
- subtotal/shipping/GST/total
- tax structure
- shipping rule applied
- manual verification state

`orderitems` should contain product name/category, quantity, unit price, MOQ, and specification snapshots.

## 5. Price-change protection test

1. Add a product to a signed-in cart.
2. Change that product's price through the backend/database.
3. Reload Cart.

The item should show that its price/product information changed and checkout should be blocked until you click **Accept current details**.

This proves the site does not silently charge a changed cart price.

## 6. Cancellation before payment

Create an order but do not simulate payment.

On the order page click **Cancel order**.

Expected:

- order status -> `CANCELLED`
- manufacturing -> `CANCELLED`
- cancellation -> `APPROVED`
- refundRequired -> `false`

## 7. Large-order verification test

The demo STANDARD product has a configured verification threshold. Create an order with a quantity that reaches it (for the demo seed, quantity 50 is enough).

The new order should show:

- `manualVerification.required = true`
- `manualVerification.status = PENDING_PAYMENT`
- order status still `PENDING`
- manufacturing does NOT start

For Milestone 6 testing only, simulate the future payment-success transition:

```bash
npm run simulate:payment-success -- --order=SEL-O-YOUR-ORDER-NUMBER
```

This script is disabled in production and is not a payment implementation.

After running it:

- paymentStatus -> `PAID`
- order status -> `AWAITING_VERIFICATION`
- manualVerification.status -> `PENDING`
- manufacturingStatus -> `AWAITING_APPROVAL`

## 8. Staff verification test

Sign in as a SALES or SUPER_ADMIN account and open:

`http://localhost:5173/admin/orders`

Select the paid large order. You should be able to:

- Approve
- Put on hold
- Reject

Expected Approve result:

- order -> `CONFIRMED`
- verification -> `APPROVED`
- manufacturing -> `NOT_STARTED`

Expected Reject result:

- order -> `CANCELLED`
- verification -> `REJECTED`
- cancellation/refundRequired -> true

## 9. Cancellation after manufacturing has begun

The rule engine is implemented, but real manufacturing-stage updates belong to Milestone 8.

Once an order's manufacturing state is `MATERIAL_PREPARATION`, `IN_PRODUCTION`, `QUALITY_CHECK`, or `READY`, a paid customer cancellation becomes a `REQUESTED` cancellation that SALES/SUPER_ADMIN must approve or reject from Order Desk.

## 10. Important boundary

Milestone 6 does NOT fake Razorpay.

All newly created orders start with:

`paymentStatus = PENDING`

Milestone 7 will add payment attempts, Razorpay, server-side verification/webhooks, retries, reconciliation, and refund records.
