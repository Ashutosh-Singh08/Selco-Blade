# Milestone 8 Verification — Manufacturing + UI Motion

Milestone 8 covers manufacturing jobs, approval gating, production stages, quantity tracking, quality checks, partial production, and a restrained scroll-motion pass across the storefront.

## 0. Keep your existing M7 environment

Do **not** replace your real `server/.env`. M8 uses the same MongoDB Atlas, JWT, checkout, and Razorpay settings already working in M7.

Run:

```bash
npm install
npm run dev
```

Expected:

```text
Frontend: http://localhost:5173
Backend:  http://localhost:5000
```

Open `http://localhost:5000` and verify:

```text
milestone = 8 - Manufacturing workflow + production tracking
```

## 1. Existing paid M7 orders

New payments create manufacturing jobs automatically. If you already have PAID orders from M7, run once:

```bash
npm run sync:manufacturing
```

This is safe to run again because each OrderItem has at most one ManufacturingJob.

After a paid order exists, Atlas should create:

```text
manufacturingjobs
```

A one-item order should normally create one job; a two-item order creates two jobs.

## 2. Create a Production staff account

Register a normal account such as:

```text
production@test.com
```

Then promote it:

```bash
npm run promote:staff -- --email=production@test.com --role=PRODUCTION
```

Sign out/in and open:

```text
http://localhost:5173/admin/manufacturing
```

A CUSTOMER, SALES-only, ACCOUNTS-only, or SHIPPING-only account must not be able to access Production APIs.

## 3. Normal paid-order workflow

Create and pay a fresh ordinary STANDARD/BOTH order.

Expected after trusted Razorpay capture:

```text
Order.status                 = CONFIRMED
Order.paymentStatus          = PAID
Order.manufacturingStatus    = NOT_STARTED
ManufacturingJob.status      = NOT_STARTED
```

Production Desk should show the job automatically.

Advance one step at a time:

```text
NOT_STARTED
→ MATERIAL_PREPARATION
→ IN_PRODUCTION
→ PROCESSING_JOINING
→ SHARPENING
→ QUALITY_CHECK
→ READY
```

A product can later use a shorter configured `manufacturingWorkflow`; `IN_PRODUCTION`, `QUALITY_CHECK`, and `READY` are preserved as core stages.

## 4. Manual-verification gate

Use/pay an order that crosses a product's manual-verification threshold.

Expected immediately after payment:

```text
Order.status                       = AWAITING_VERIFICATION
Order.manufacturingStatus          = AWAITING_APPROVAL
Order.manualVerification.status    = PENDING
ManufacturingJob.status            = AWAITING_APPROVAL
```

Production Desk must not allow manufacturing to start.

As SALES/SUPER_ADMIN, approve the order from Order Desk.

Expected:

```text
Order.status                    = CONFIRMED
Order.manufacturingStatus       = NOT_STARTED
ManufacturingJob.status         = NOT_STARTED
```

Only then should Production controls unlock.

## 5. Partial production

Move a job to `IN_PRODUCTION`.

For an order quantity of 100, record:

```text
Batch 1 = 60
```

Expected:

```text
orderedQuantity  = 100
producedQuantity = 60
```

The customer order page should show the manufacturing job and its progress. Internal production notes must not appear to the customer.

Move through configured processing stages to `QUALITY_CHECK`.

## 6. Quality check

With 60 produced, record:

```text
Passed   = 58
Rejected = 2
```

Expected:

```text
qualityPassedQuantity   = 58
qualityRejectedQuantity = 2
remaining to deliver    = 42
```

Because 2 were rejected, replacement production is allowed. While still in QUALITY_CHECK, record additional production batches as needed.

Example final state:

```text
ordered            = 100
produced           = 102
quality passed     = 100
quality rejected   = 2
```

Now `READY` is allowed.

Trying to mark READY before `qualityPassedQuantity === orderedQuantity` must fail.

## 7. Multiple order items

Create/pay an order containing two products.

Expected:

```text
Order
├── ManufacturingJob A
└── ManufacturingJob B
```

The order-level manufacturing status is an aggregate. `READY_TO_SHIP` must not be set until all jobs are READY.

When all active jobs become READY:

```text
Order.manufacturingStatus = READY
Order.shippingStatus      = READY_TO_SHIP
```

Shipment creation/tracking itself belongs to M9.

## 8. Cancellation safety

### Before manufacturing starts

A paid customer cancellation can cancel the order according to the M6 rules. Any existing manufacturing jobs should become `CANCELLED`.

### After manufacturing begins

Customer cancellation should enter review rather than immediately destroying production history. While cancellation is REQUESTED, Production mutations are blocked.

If cancellation is approved, jobs are cancelled and retained historically.

## 9. Production history

Production Desk should show job history for:

```text
JOB creation
STAGE changes
PRODUCTION batches
QUALITY checks
NOTE updates
CANCELLED transition
```

This history stays separate from customer-visible status information.

## 10. Customer manufacturing progress

Open the paid order as the customer:

```text
/orders/SEL-O-...
```

Once a job exists, verify the **Manufacturing Progress** card shows:

- job number
- product
- current stage
- ordered quantity
- quality-passed quantity
- progress line
- configured workflow stages

It must not expose `internalNote` or internal production history notes.

## 11. Scroll-motion UI pass

Check the homepage slowly from top to bottom.

Expected restrained motion:

- hero copy/art enter on page load
- buying-path cards reveal on scroll
- product cards reveal with a short stagger
- custom-specification section reveals
- application cards reveal in sequence
- principles and assurance cards reveal subtly
- section headings reveal throughout pages using `SectionHeading`
- product/application cards keep small hover movement/image zoom

Also test the Products, Applications, About, and customer Order Detail pages.

Motion should feel fast and subtle, not like a presentation.

## 12. Reduced motion

Enable the operating system/browser **Reduce motion** accessibility preference and refresh.

Expected:

- content is immediately visible
- reveal/hero animations are disabled
- no content becomes inaccessible because animation was disabled

## 13. Backend tests

Run:

```bash
npm test
```

The package should include the existing M1–M7 rules plus M8 manufacturing-rule tests.

## M8 completion checklist

- [ ] Production role can access Production Desk
- [ ] customer/non-production roles cannot access Production APIs
- [ ] paid ordinary order automatically gets jobs
- [ ] large paid order remains AWAITING_APPROVAL
- [ ] Sales approval unlocks manufacturing
- [ ] stages advance only through configured workflow
- [ ] partial production batches work
- [ ] QC passed/rejected quantities work
- [ ] rejected pieces allow replacement production
- [ ] READY blocked until ordered quantity passes QC
- [ ] multiple jobs aggregate correctly
- [ ] all jobs READY -> order READY / shipping READY_TO_SHIP
- [ ] cancellation freezes/cancels production correctly
- [ ] customer sees public progress but not internal notes
- [ ] scroll reveals/hover polish work
- [ ] reduced-motion preference is respected
