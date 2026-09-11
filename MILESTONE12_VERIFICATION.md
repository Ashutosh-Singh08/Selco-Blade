# Milestone 12 Verification Guide

> **Payment-flow update:** sections in the original M12 guide that test Razorpay checkout are superseded by `M12_1_MANUAL_ORDER_FLOW_VERIFICATION.md`. Selco launch now uses `PAYMENT_FLOW=manual_confirmation`. Razorpay is dormant.

This is the final production-readiness pass. Verify locally with **Test Mode services first**. Live credentials are not required for local verification.

## 0. Upgrade safely

Preserve from your working M11.3 project:

```text
server/.env
server/uploads/   (only if you still use local development uploads)
```

Install:

```bash
npm install
```

M12 adds no mandatory npm dependency beyond the existing project packages.

## 1. Configure local OTP

Add to `server/.env`:

```env
EMAIL_PROVIDER=console
OTP_SECRET=<long random secret different from JWT_SECRET>
OTP_TTL_MINUTES=10
OTP_RESEND_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5
OTP_MAX_SENDS_PER_HOUR=5
```

Generate the secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Keep Razorpay on Test Mode during local testing.

## 2. Customer registration — mandatory email verification

Open `/register`.

1. Enter a new email.
2. Click **Send verification code**.
3. Read the OTP from the backend terminal (`EMAIL_PROVIDER=console`).
4. Try one wrong code — it must fail.
5. Enter the correct code.
6. Complete profile + password.
7. Account should be created and automatically logged in.

Atlas `users` should show:

```text
emailVerifiedAt: <date>
registrationMethod: EMAIL_OTP
role: CUSTOMER
```

The OTP itself must not be stored as plaintext in `emailotpchallenges`.

## 3. Future login — password only

Log out.

Open `/login` and enter:

```text
registered email
password
```

The customer must sign in without receiving another OTP.

## 4. Forgot password

From Login choose **Forgot password?**

1. enter the email
2. request code
3. enter OTP from terminal
4. choose a new password
5. sign in using the new password
6. old password must fail

The reset should invalidate sessions issued before the password reset.

## 5. OTP abuse controls

Verify:

- resend is disabled during the UI cooldown
- rapid repeated OTP API requests eventually return HTTP 429
- incorrect OTP attempts are limited
- an expired/used verification token cannot be reused
- forgot-password request does not disclose whether an account exists

## 6. Staff login

Existing staff accounts continue to use email + password. Staff do not go through customer registration and customer storefront actions remain role-restricted.

Test at minimum:

```text
CUSTOMER
SALES
PRODUCTION
ACCOUNTS
SHIPPING
SUPER_ADMIN
```

## 7. Dummy/placeholder cleanup

Dry-run:

```bash
cd server
npm run sanitize:production-data
```

Inspect the report. Then, if correct:

```bash
npm run sanitize:production-data -- --apply
```

Expected safe behavior:

- `DEMO-*` products become inactive
- known placeholder invoice website/email values are cleared
- no customer/order/quote/invoice/payment history is deleted
- test-like users are only listed for manual review

Return to Admin and configure all real client values you now know.

## 8. Production Readiness panel

As `SUPER_ADMIN`:

```text
Admin → Settings & Staff → Production Readiness
```

Use **Run launch check**.

It should identify unresolved configuration without displaying secret values.

CLI equivalents:

```bash
npm run check:production
npm run check:launch
```

Do not expect `check:launch` to pass locally while you intentionally use Test Razorpay/console email.

## 9. Security regression

Confirm normal browser flows still work, then check:

- unknown cross-origin unsafe request is blocked
- excessive login attempts return 429
- media uploader rejects a renamed/non-matching file type
- disabled user cannot authenticate
- customer cannot access staff APIs
- individual staff roles cannot access unrelated admin APIs
- API errors include `X-Request-Id`

## 10. Razorpay Test regression

Keep your existing Test Mode/zrok configuration and test:

- successful payment
- failed payment + retry
- `Check payment status` reconciliation
- webhook record in `webhookevents`
- ordinary paid order state
- large-order verification state
- controlled test refund/reconciliation

M12 did not replace the tested M7 payment engine; it added environment-mode validation and launch checks around it.

## 11. Existing commerce regression

Verify one complete flow:

```text
Customer registration/login
→ product
→ cart
→ checkout
→ Razorpay Test payment
→ invoice
→ manufacturing
→ QC
→ shipping
→ delivered
```

Also verify:

- custom quote workflow
- manual/offline invoice
- product/application image management
- homepage hero media
- admin audit logs

## 12. Automated checks

After `npm install`:

```bash
npm test
npm run build
```

During M12 packaging, all dependency-free server tests executed successfully; a complete local `npm test` should be rerun after dependencies are installed.

## 13. Before real launch

Do **not** paste real secrets into chat or commit them.

Complete the separate guides:

- `EMAIL_OTP_SETUP.md`
- `RAZORPAY_LIVE_SETUP.md`
- `PRODUCTION_DEPLOYMENT.md`
- `BACKUP_RECOVERY.md`

Then run:

```bash
npm run check:launch
```

Only after that switch the deployed backend to real production traffic.