# Milestone 4 Verification — Authentication & Customer Accounts

Milestone 4 adds registration, login, secure HTTP-only-cookie JWT sessions, customer profiles, individual/business accounts, GSTIN storage, password changes, and multiple saved addresses.

## Before running

Keep your existing Atlas `MONGODB_URI` and port settings in `server/.env`. Add a local JWT secret:

```env
JWT_SECRET=replace-this-with-a-long-random-local-secret
JWT_EXPIRES_DAYS=7
AUTH_COOKIE_NAME=selco_auth
```

For local development the server has a fallback secret, but an explicit secret is recommended and production refuses to operate without one.

## Start

```bash
npm install
npm run dev
```

Expected URLs:

- Frontend: http://localhost:5173
- API: http://localhost:5000
- Health: http://localhost:5000/api/health

## Browser verification

1. Open `/register`.
2. Create an INDIVIDUAL test account.
3. Confirm you are automatically taken to `/account`.
4. Refresh the page. You should remain signed in; the token is in an HTTP-only cookie, not localStorage.
5. Open Profile, edit name/phone, save, then refresh.
6. Open Addresses and create two addresses.
7. Mark one as default Shipping and the other as default Billing.
8. Edit an address and confirm Atlas updates.
9. Open Security and change the password.
10. Sign out and confirm `/account` redirects to `/login`.
11. Sign in with the new password.
12. Sign out again and create a BUSINESS account with Company Name and optionally GSTIN.

## Atlas verification

After registration/address testing, the current database should additionally contain:

- `users`
- `addresses`

Open a user document and confirm there is a `passwordHash` but no plaintext password. The browser API responses should never contain `passwordHash`.

## API verification (optional)

Cookie authentication is easiest to test in the browser. In Postman, enable the cookie jar for `localhost`.

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `PATCH /api/auth/profile`
- `PATCH /api/auth/password`
- `POST /api/auth/logout`
- `GET /api/addresses`
- `POST /api/addresses`
- `PATCH /api/addresses/:id`
- `DELETE /api/addresses/:id`

## What is intentionally not in Milestone 4

Orders, checkout, quotes, payment, manufacturing, shipping, invoices, and admin roles are later milestones. The customer account is ready for those workflows but does not invent them early.
