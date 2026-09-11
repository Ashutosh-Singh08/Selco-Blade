# Real Email OTP Setup — Selco M12

The customer auth model is intentionally:

1. First registration: email → OTP → profile/password → account created.
2. Future login: email + password only.
3. Forgot password: email → OTP → set a new password.

This is **email OTP**, not "Sign in with Google" OAuth. A customer can receive the code in Gmail, Outlook or any valid mailbox.

## A. Local testing — no email service required

In `server/.env`:

```env
EMAIL_PROVIDER=console
OTP_SECRET=generate-a-long-random-secret
OTP_TTL_MINUTES=10
OTP_RESEND_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5
OTP_MAX_SENDS_PER_HOUR=5
```

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Start the server and register from `/register`. The terminal prints a line similar to:

```text
[email:console] REGISTER OTP for customer@domain.com: 123456
```

The OTP is not returned to the browser API response.

## B. Production email with Resend

M12 uses Resend through its HTTPS API, so no SMTP password or extra npm SDK is required.

1. Create/use the business Resend account.
2. Add the real Selco sending domain in **Domains**.
3. Add the DNS records Resend shows for sending authentication (including SPF/DKIM) at the domain/DNS provider.
4. Wait until the sending domain is verified.
5. Create an API key. Prefer a **Sending access** key restricted to the Selco domain rather than a full-access account key.
6. Store it only in the deployed backend's secret/environment manager.
7. Configure the sender address on the verified domain.

Production environment:

```env
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_...
EMAIL_FROM=Selco Blade Industries <no-reply@your-real-domain.com>
OTP_SECRET=<different long random secret from JWT_SECRET>
```

Never put `RESEND_API_KEY` or `OTP_SECRET` in `client/.env` or source control.

Official references:
- https://resend.com/docs
- https://resend.com/docs/dashboard/domains/introduction
- https://resend.com/docs/dashboard/api-keys/introduction

## C. Verification checklist

- Register with a real Gmail address and receive the 6-digit code.
- A wrong code is rejected and consumes an attempt.
- The code expires.
- Resend is blocked during the cooldown.
- Registration cannot complete without a verified-session token.
- Once registered, log out and sign in using only email + password.
- Forgot Password sends another OTP and lets the user set a new password.
- The old password no longer works.
- Existing sessions are invalidated after password reset/change.

## Security implemented

- 6-digit code generated with Node `crypto.randomInt`
- HMAC stored instead of plaintext OTP
- expiry and single-use completion token
- limited attempts
- resend cooldown
- per-IP route rate limiting plus per-email send limit
- generic forgot-password request response
- HTTP-only auth cookie

For horizontally scaled multi-instance deployments, replace the in-memory route limiter with a shared Redis-backed limiter so all API instances share the same counters. The OTP's database-backed per-email controls continue to apply regardless.
