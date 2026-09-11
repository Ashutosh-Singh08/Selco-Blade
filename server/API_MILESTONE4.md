# Milestone 4 API — Authentication & Customer Accounts

All successful responses use `{ "success": true, ... }`. Authentication is carried by the `selco_auth` HTTP-only cookie (or the name configured by `AUTH_COOKIE_NAME`). Browser clients must send credentials; the included frontend does this automatically.

## Register

`POST /api/auth/register`

```json
{
  "name": "Test Customer",
  "email": "customer@example.com",
  "phone": "+91 9999999999",
  "password": "test-password-123",
  "accountType": "INDIVIDUAL"
}
```

Business example:

```json
{
  "name": "Purchase Manager",
  "email": "purchase@example.com",
  "phone": "+91 9999999999",
  "password": "test-password-123",
  "accountType": "BUSINESS",
  "companyName": "Example Industries",
  "gstin": "22AAAAA0000A1Z5"
}
```

GSTIN is optional but format-validated when supplied.

## Login / logout / session

- `POST /api/auth/login` — `{ "email": "...", "password": "..." }`
- `POST /api/auth/logout`
- `GET /api/auth/me` — authenticated user

## Profile

`PATCH /api/auth/profile`

Supported customer fields: `name`, `phone`, `accountType`, `companyName`, `gstin`. Email mutation is intentionally not supported yet.

`PATCH /api/auth/password`

```json
{
  "currentPassword": "old-password",
  "newPassword": "new-password"
}
```

## Addresses

All routes require authentication.

- `GET /api/addresses`
- `POST /api/addresses`
- `PATCH /api/addresses/:id`
- `DELETE /api/addresses/:id`

Example:

```json
{
  "label": "Factory",
  "recipientName": "Purchase Manager",
  "companyName": "Example Industries",
  "phone": "+91 9999999999",
  "line1": "Industrial Area, Phase 1",
  "line2": "Plot 10",
  "city": "Kurukshetra",
  "state": "Haryana",
  "postalCode": "136118",
  "country": "India",
  "isDefaultBilling": true,
  "isDefaultShipping": true
}
```

When an address is made the default billing or shipping address, the same flag is automatically removed from the user's other saved addresses.

---

## Cart isolation patch (Milestone 4.1)

Authenticated cart routes require the JWT cookie:

```text
GET    /api/cart
POST   /api/cart/items
PATCH  /api/cart/items/:productId
DELETE /api/cart/items/:productId
DELETE /api/cart
POST   /api/cart/merge
```

`POST /api/cart/items`

```json
{
  "productId": "PRODUCT_OBJECT_ID",
  "quantity": 5
}
```

`POST /api/cart/merge` accepts guest cart identifiers/quantities only. Product names and prices from localStorage are not trusted; current product data is read from MongoDB.
