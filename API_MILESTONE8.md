# Milestone 8 API — Manufacturing

Production endpoints require the Selco HTTP-only auth cookie and one of:

```text
PRODUCTION
SUPER_ADMIN
```

## Data model

`ManufacturingJob` is linked one-to-one with an `OrderItem` and snapshots the product name, SKU, category, ordered quantity, and manufacturing workflow.

Key fields:

```text
jobNumber
order
orderItem
customer
product
category
productSnapshot
orderedQuantity
producedQuantity
qualityPassedQuantity
qualityRejectedQuantity
status
workflowSnapshot
productionBatches[]
qualityChecks[]
internalNote
history[]
```

Detailed job statuses:

```text
AWAITING_APPROVAL
NOT_STARTED
MATERIAL_PREPARATION
IN_PRODUCTION
PROCESSING_JOINING
SHARPENING
QUALITY_CHECK
READY
CANCELLED
```

Order-level manufacturing state remains the coarser M6 state machine:

```text
NOT_STARTED
AWAITING_APPROVAL
MATERIAL_PREPARATION
IN_PRODUCTION
QUALITY_CHECK
READY
CANCELLED
```

Detailed processing/jointing and sharpening therefore aggregate to `Order.manufacturingStatus = IN_PRODUCTION`.

## List jobs

```http
GET /api/admin/manufacturing?q=&status=&page=&limit=
```

## Get one job

```http
GET /api/admin/manufacturing/:jobNumberOrId
```

## Advance stage

```http
PATCH /api/admin/manufacturing/:id/stage
Content-Type: application/json

{
  "stage": "IN_PRODUCTION",
  "note": "Material batch prepared."
}
```

Rules:

- payment must be PAID
- order must be CONFIRMED
- manual verification must be APPROVED when required
- cancellation cannot be under review
- stage advances only to the next configured stage
- QUALITY_CHECK requires produced quantity > 0
- READY requires quality-passed quantity >= ordered quantity

## Record a production batch

```http
POST /api/admin/manufacturing/:id/production-batches
Content-Type: application/json

{
  "quantity": 60,
  "note": "First production batch"
}
```

The job supports partial production. Rejected QC pieces increase the permitted replacement-production total.

## Record quality results

```http
POST /api/admin/manufacturing/:id/quality-checks
Content-Type: application/json

{
  "passedQuantity": 58,
  "rejectedQuantity": 2,
  "note": "Two pieces rejected during final inspection."
}
```

Quality results cannot exceed produced-but-uninspected quantity.

## Update internal production note

```http
PATCH /api/admin/manufacturing/:id/note
Content-Type: application/json

{
  "internalNote": "Machine setup / material lot / internal context"
}
```

This field is never included in the customer manufacturing summary returned with orders.

## Job creation

Manufacturing jobs are synchronized after trusted payment capture.

Normal paid order:

```text
PAID + no manual verification
→ job NOT_STARTED
```

Large/manual-verification order:

```text
PAID + verification pending
→ job AWAITING_APPROVAL
```

After Sales approval:

```text
AWAITING_APPROVAL
→ NOT_STARTED
```

For paid orders created before M8:

```bash
npm run sync:manufacturing
```

## Product workflow configuration

`Product` now supports:

```json
{
  "manufacturingWorkflow": [
    "MATERIAL_PREPARATION",
    "IN_PRODUCTION",
    "PROCESSING_JOINING",
    "SHARPENING",
    "QUALITY_CHECK",
    "READY"
  ]
}
```

Non-required middle stages may be omitted. The engine always retains the core `IN_PRODUCTION`, `QUALITY_CHECK`, and `READY` stages. The workflow is snapshotted into the OrderItem and ManufacturingJob so later product edits do not rewrite historical production workflows.

## Customer exposure

Existing customer order endpoints now include a safe `manufacturingJobs` summary with:

```text
job number
product snapshot
ordered quantity
produced quantity
quality-passed quantity
remaining quantity
status
workflow snapshot
started/ready timestamps
```

Internal notes, production-batch notes, QC notes, and internal job history are not returned in this customer summary.

## Atlas collection

```text
ManufacturingJob -> manufacturingjobs
```
