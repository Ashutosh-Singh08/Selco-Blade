# Milestone 9 Verification — Shipping & Tracking

M9 covers shipment creation, courier/tracking, partial shipments and delivery statuses.

## 0. Keep the M8/M7 environment

Do not replace your real `server/.env`.

Run:

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:5000
```

Expected:

```text
milestone = 9 - Shipping, tracking & partial shipments
```

## 1. Create Shipping staff

Register:

```text
shipping@test.com
```

Promote:

```bash
npm run promote:staff -- --email=shipping@test.com --role=SHIPPING
```

Sign out/in and open:

```text
http://localhost:5173/admin/shipping
```

A normal CUSTOMER/SALES/PRODUCTION/ACCOUNTS account must not have Shipping Desk access.

## 2. Prepare a shipment-ready order

Use a paid, confirmed order with a ManufacturingJob in `QUALITY_CHECK`.

Example order quantity:

```text
100
```

Record production/QC so that only 60 are currently quality-passed:

```text
Produced      60
QC passed     60
QC rejected    0
```

Do **not** need to mark the manufacturing job READY yet.

Expected M9 handoff:

```text
Order.shippingStatus = READY_TO_SHIP
Available to ship     = 60
```

This verifies partial manufacturing can feed partial shipping.

## 3. Create the first partial shipment

Shipping Desk -> Ready quantities -> select the order.

Verify the row shows roughly:

```text
Ordered        100
QC passed       60
Allocated        0
Available       60
```

Create:

```text
Shipment 1 = 60 units
```

Atlas should create:

```text
shipments
```

The shipment begins as:

```text
READY_TO_SHIP
```

The same 60 units must no longer be available for a second shipment.

## 4. Dispatch safety

Try moving Shipment 1 to `SHIPPED` without courier/tracking.

Expected: backend rejection.

Add test details:

```text
Courier: Blue Dart
Tracking: TEST-TRACK-001
```

Then dispatch.

Expected:

```text
Shipment.status       = SHIPPED
Shipment.dispatchDate = timestamp
Order.shippingStatus  = SHIPPED
```

## 5. Customer tracking

Login as the customer and open the order.

Verify **Shipping & Tracking** shows:

- shipment number
- courier
- tracking number
- 60-unit shipment item
- Shipped status
- status history
- dispatch timestamp

It must not show Shipping Desk `internalNote` or internal `shippingCost`.

Because only part of a 100-unit order was dispatched, the UI should make it clear that fulfilment is still partial/in progress.

## 6. Delivery progression

Shipping Desk advance:

```text
SHIPPED
→ IN_TRANSIT
→ OUT_FOR_DELIVERY
→ DELIVERED
```

After the first 60-unit shipment is delivered:

```text
Delivered quantity = 60 / 100
```

The whole order must **not** become `COMPLETED` yet.

## 7. Produce and ship the remainder

Back in Production Desk, produce/QC the remaining 40 so total quality-passed quantity reaches 100.

Shipping Desk should now show:

```text
Ordered       100
QC passed     100
Allocated      60
Available      40
Delivered      60
```

Create:

```text
Shipment 2 = 40 units
```

Dispatch and progress it to `DELIVERED`.

Expected final aggregate:

```text
Delivered quantity    = 100 / 100
Order.shippingStatus  = DELIVERED
Order.status           = COMPLETED
```

The customer order page should show both shipment cards independently.

## 8. Failed courier path

On a fresh shipment test:

```text
SHIPPED -> FAILED
```

Then verify either:

```text
FAILED -> IN_TRANSIT
```

if courier movement resumes, or:

```text
FAILED -> RETURNED
```

if the parcel returns.

## 9. Returned shipment allocation

If a 20-unit shipment becomes `RETURNED`, those 20 units should no longer count as actively allocated.

Expected:

```text
available quantity increases by 20
```

Shipping can create a replacement shipment without exceeding quality-passed stock.

## 10. Cancellation before dispatch

Create a `READY_TO_SHIP` shipment but do not dispatch it.

If the linked order cancellation is later approved according to the existing M6 rules, that pre-dispatch shipment should become internally `CANCELLED`, preserving history while releasing its allocation.

Once an order has actually entered SHIPPED/IN_TRANSIT/etc., the checkout cancellation path remains blocked and a later return/replacement policy is required.

## 11. Multi-item order

For an order with two products, Shipping Desk must calculate available quantity independently per `OrderItem`/ManufacturingJob.

A shipment may contain quantities from one or more order items, but cannot exceed each item's own quality-passed unallocated quantity.

## 12. Backend tests

Run:

```bash
npm test
```

Expected M9 pure-rule suite includes tests for:

- available-to-ship calculation
- shipment status transitions
- allocation release on return/cancellation
- ready-to-ship aggregate
- partial-shipment aggregate
- full-delivery aggregate

## Completion checklist

- [ ] Shipping staff role works
- [ ] quality-passed partial quantity appears in Shipping Desk
- [ ] first partial shipment created
- [ ] duplicate allocation rejected
- [ ] courier/tracking required before dispatch
- [ ] customer tracking visible
- [ ] partial delivery does not complete order
- [ ] second shipment completes remaining quantity
- [ ] full delivery completes order
- [ ] failed/returned path works
- [ ] returned quantity can be reshipped
- [ ] customer never sees internal shipping notes/cost
