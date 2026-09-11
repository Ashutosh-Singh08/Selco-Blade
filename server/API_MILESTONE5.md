# Milestone 5 Quote API

All customer quote endpoints require the normal HTTP-only-cookie authenticated session.
All `/api/admin/quotes` endpoints additionally require `SALES` or `SUPER_ADMIN`.

## Create quote

`POST /api/quotes`

Example custom request:

```json
{
  "requestType": "CUSTOM_CONFIGURATION",
  "category": "bandknife-blades",
  "quantity": 10,
  "contact": {
    "name": "Buyer Name",
    "phone": "+91...",
    "companyName": "Example Industries"
  },
  "specifications": [
    { "definitionId": "...", "value": { "amount": 5200, "unit": "mm" } }
  ],
  "application": "Foam cutting",
  "machineDetails": "Machine model",
  "additionalRequirements": "..."
}
```

Bulk requests use `requestType: BULK_PRICE` and a `productId`. The backend snapshots the listed product specification instead of trusting client-supplied product specifications.

## Customer actions

- `GET /api/quotes/my`
- `GET /api/quotes/my/:identifier`
- `POST /api/quotes/my/:identifier/accept`
- `POST /api/quotes/my/:identifier/decline`
- `POST /api/quotes/my/:identifier/cancel`

The identifier may be the MongoDB ID or quote number for customer GET/action routes.

## Staff actions

- `GET /api/admin/quotes?status=QUOTE_REQUESTED&requestType=CUSTOM_CONFIGURATION&q=...`
- `GET /api/admin/quotes/:identifier`
- `PATCH /api/admin/quotes/:id/review`
- `PATCH /api/admin/quotes/:id/send`
- `PATCH /api/admin/quotes/:id/decline`
- `PATCH /api/admin/quotes/:id/notes`

Send payload:

```json
{
  "amount": 25000,
  "currency": "INR",
  "validUntil": "2026-09-10T18:30:00.000Z",
  "pricingNotes": "Customer-facing commercial note",
  "adminNotes": "Internal sales note"
}
```

## Locking

Accepted, declined, cancelled and expired quotes are historical locked records. There is no endpoint that edits an accepted quotation in place.
