# Selco Blade Industries — Milestone 12 API

Milestone 12 keeps the existing M1–M11.3 commerce APIs and adds production authentication, readiness, health, company-profile and security behavior.

## Customer authentication

### Request registration OTP
`POST /api/auth/register/request-otp`

```json
{ "email": "customer@domain.com" }
```

Returns `202` with resend/expiry timing. In local development with `EMAIL_PROVIDER=console`, the OTP is printed to the **server terminal only**. In production it is delivered through the configured email provider.

### Verify registration OTP
`POST /api/auth/register/verify-otp`

```json
{ "email": "customer@domain.com", "otp": "123456" }
```

Returns a short-lived, single-use `verificationToken` used only to complete registration.

### Complete registration
`POST /api/auth/register/complete`

```json
{
  "verificationToken": "...",
  "email": "customer@domain.com",
  "name": "Customer Name",
  "phone": "",
  "accountType": "INDIVIDUAL",
  "companyName": "",
  "gstin": "",
  "password": "strong password",
  "confirmPassword": "strong password"
}
```

The account is created only after the email OTP has been verified. A secure HTTP-only session cookie is issued after successful registration.

### Normal future login
`POST /api/auth/login`

```json
{ "email": "customer@domain.com", "password": "..." }
```

OTP is **not** required for normal future login.

### Forgot password — request OTP
`POST /api/auth/password-reset/request-otp`

```json
{ "email": "customer@domain.com" }
```

The response is intentionally generic whether or not the account exists.

### Forgot password — verify OTP
`POST /api/auth/password-reset/verify-otp`

```json
{ "email": "customer@domain.com", "otp": "123456" }
```

Returns a short-lived `verificationToken`.

### Forgot password — set new password
`POST /api/auth/password-reset/complete`

```json
{
  "email": "customer@domain.com",
  "verificationToken": "...",
  "newPassword": "new strong password",
  "confirmPassword": "new strong password"
}
```

All previously issued sessions for that account are invalidated using `authVersion`.

## Public business information

### Company profile
`GET /api/company`

Returns only public company fields configured in Invoice Settings. The storefront Footer/Contact page use this instead of hard-coded dummy contact details.

## Health

- `GET /api/health` — dependency-aware health
- `GET /api/health/live` — process liveness
- `GET /api/health/ready` — basic readiness for a load balancer/orchestrator

## Admin production readiness

`GET /api/admin/readiness`

`SUPER_ADMIN` only. Returns configuration/data checks without returning API keys or secrets.

Launch-mode check:

`GET /api/admin/readiness?launch=true`

Launch mode additionally requires Live Razorpay and treats unresolved launch warnings as blockers in the CLI check.

## CLI readiness / cleanup

From the project root:

```bash
npm run check:production
npm run check:launch
```

Safe cleanup is dry-run first:

```bash
cd server
npm run sanitize:production-data
npm run sanitize:production-data -- --apply
```

The cleanup script can deactivate `DEMO-*` products and clear known placeholder invoice website/email values. It **never deletes users, orders, quotes, invoices, payments or business history**.

## Payment webhook

Existing endpoint remains:

`POST /api/payments/webhook`

It is mounted before JSON parsing so Razorpay signature verification receives the exact raw payload. Existing M7 idempotency/reconciliation/refund handling remains in place.

## Security behavior added in M12

- strict allowed-origin CORS with credentials
- browser unsafe-method origin checks
- general/login/OTP/media-upload rate limits
- `$`/prototype-pollution key rejection in JSON/query input
- request IDs on responses/errors
- secure cookie configuration for production
- media MIME-signature validation
- environment validation before production startup
- graceful shutdown on `SIGINT` / `SIGTERM`
- generic production 5xx responses

