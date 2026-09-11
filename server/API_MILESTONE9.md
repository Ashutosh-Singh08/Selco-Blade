# Milestone 9 API — Shipping, Tracking & Partial Shipments

All Shipping Desk endpoints require the Selco HTTP-only auth cookie and one of:

```text
SHIPPING
SUPER_ADMIN
```

## Data model

`Shipment` contains:

```text
shipmentNumber
order
customer
status
items[]
shippingAddressSnapshot
courier
trackingNumber
shippingCost
publicNote
internalNote
dispatchDate
deliveryDate
failedAt
returnedAt
history[]
```

Each shipment item snapshots the product name/SKU and references its `OrderItem` + `ManufacturingJob`.

## Shipment statuses

```text
READY_TO_SHIP
SHIPPED
IN_TRANSIT
OUT_FOR_DELIVERY
DELIVERED
FAILED
RETURNED
CANCELLED   (internal pre-dispatch cancellation)
```

Normal flow:

```text
READY_TO_SHIP -> SHIPPED -> IN_TRANSIT -> OUT_FOR_DELIVERY -> DELIVERED
```

`FAILED` can resume to `IN_TRANSIT` or move to `RETURNED`.

## List orders with fulfilment availability

```http
GET /api/admin/shipping/orders?q=&ready=true&page=&limit=
```

Each order includes fulfilment rows:

```text
orderedQuantity
qualityPassedQuantity
allocatedQuantity
availableQuantity
deliveredQuantity
```

`availableQuantity = qualityPassedQuantity - quantity already allocated to active shipments`.

## Get one shipping order

```http
GET /api/admin/shipping/orders/:orderNumberOrId
```

Returns the order, fulfilment availability and existing shipments.

## Create a shipment

```http
POST /api/admin/shipping/orders/:orderNumberOrId/shipments
Content-Type: application/json

{
  "items": [
    { "orderItemId": "...", "quantity": 60 }
  ],
  "courier": "Blue Dart",
  "trackingNumber": "TRACK123",
  "shippingCost": 350,
  "publicNote": "First partial shipment",
  "internalNote": "Packed in two cartons"
}
```

Rules:

- order must be paid and confirmed
- manual verification must be approved when required
- cancellation cannot be under review
- only quality-passed quantities may be allocated
- the same units cannot be allocated twice
- partial shipment quantities are allowed
- courier/tracking can be added after creation, but are mandatory before `SHIPPED`

## List shipments

```http
GET /api/admin/shipping?q=&status=&page=&limit=
```

Search covers shipment number, tracking number, courier and linked order/customer.

## Get shipment

```http
GET /api/admin/shipping/:shipmentNumberOrId
```

## Update shipment details

```http
PATCH /api/admin/shipping/:id
Content-Type: application/json

{
  "courier": "Blue Dart",
  "trackingNumber": "TRACK123",
  "shippingCost": 350,
  "publicNote": "Courier collected the parcel.",
  "internalNote": "Internal logistics context"
}
```

Closed `DELIVERED`, `RETURNED` and `CANCELLED` shipments are not editable.

## Advance shipment status

```http
PATCH /api/admin/shipping/:id/status
Content-Type: application/json

{
  "status": "SHIPPED",
  "note": "Dispatched from Selco facility."
}
```

Dispatch requires both courier and tracking number.

## Customer order exposure

Existing customer order endpoints now include:

```text
shipments[]
fulfillment.items[]
fulfillment.totals
```

The public shipment summary includes courier/tracking/status/history but omits `internalNote` and internal shipping cost.

## Order aggregate shipping state

The order keeps the approved coarse shipping states:

```text
NOT_READY
READY_TO_SHIP
SHIPPED
IN_TRANSIT
OUT_FOR_DELIVERY
DELIVERED
FAILED
RETURNED
```

For partial shipments, shipment records are the source of truth for exact parcel-level status. The customer UI explicitly indicates partial shipment progress instead of pretending that one order always equals one parcel.

When all ordered units are delivered:

```text
Order.shippingStatus = DELIVERED
Order.status         = COMPLETED
```

## Atlas collection

```text
Shipment -> shipments
```
