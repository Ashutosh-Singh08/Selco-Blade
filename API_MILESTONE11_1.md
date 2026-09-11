# Milestone 11.1 API Notes

## Staff/customer separation
The following customer APIs now require the authenticated user role to be `CUSTOMER` in addition to authentication:

```text
/api/cart/*
/api/quotes/*
/api/orders/*
/api/payments/orders/*
/api/invoices/my/*
```

Staff roles therefore receive HTTP 403 if they attempt customer transaction operations directly.

## Admin global search

```http
GET /api/admin/search?q=<text>
```

Allowed roles:

```text
SALES
PRODUCTION
ACCOUNTS
SHIPPING
SUPER_ADMIN
```

The result set is role-scoped:

- SALES: customer, order, quote and product results
- PRODUCTION: manufacturing jobs
- ACCOUNTS: invoices and payments
- SHIPPING: shipments
- SUPER_ADMIN: combined results

Example response item:

```json
{
  "type": "ORDER",
  "id": "...",
  "title": "SEL-O-2026-00124",
  "subtitle": "ABC Industries · CONFIRMED",
  "path": "/admin/orders"
}
```

The search endpoint returns at most 18 compact navigation results and does not expose customer storefront actions to staff.
