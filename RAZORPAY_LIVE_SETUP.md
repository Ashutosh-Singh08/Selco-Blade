# Razorpay Live Setup — DORMANT / Future Option

> **Not required for Selco launch.** The current launch configuration is `PAYMENT_FLOW=manual_confirmation`, so Razorpay checkout, payment APIs and webhooks are not mounted. Keep this file only if the client decides to restore online gateway payments later.

To reactivate in the future, first re-test the complete gateway flow in staging and then set `PAYMENT_FLOW=razorpay`. Do not mix that future flow with the current seller-confirmation workflow without an explicit migration/review.

# Razorpay Live Setup — Selco M12

The current payment implementation already performs server-side Razorpay Order creation, checkout-signature verification, provider reconciliation, raw webhook signature verification, idempotent webhook processing and refunds.

M12 adds explicit `RAZORPAY_MODE=test|live` validation so a test key cannot accidentally be treated as a live key.

## 1. Finish the website first

Keep local/staging on:

```env
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

Finish the end-to-end tests in Test Mode before touching Live credentials.

## 2. Complete Razorpay merchant onboarding

The client must own/control the merchant account. Complete the required business/KYC/onboarding and provide the website details Razorpay requests. Live API key availability depends on the merchant account/website being ready for Live Mode.

## 3. Generate Live API keys

In Razorpay Dashboard switch to **Live Mode** and generate the Live key pair under Account & Settings → API Keys / Website and app settings.

Production backend only:

```env
RAZORPAY_MODE=live
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=<live secret>
```

Do not reuse Test keys. Do not place `RAZORPAY_KEY_SECRET` in the frontend.

## 4. Create the Live webhook

Once the backend is deployed over public HTTPS, create the webhook in **Live Mode** with:

```text
https://YOUR_REAL_API_DOMAIN/api/payments/webhook
```

Select the events handled by the Selco backend:

- `payment.authorized`
- `payment.captured`
- `payment.failed`
- `order.paid`
- `refund.created`
- `refund.processed`
- `refund.failed`

Choose a strong webhook secret and store the exact same value in the production backend:

```env
RAZORPAY_WEBHOOK_SECRET=<strong independent secret>
```

zrok is only needed when Razorpay must reach your **local** machine. It is not needed after deployment because the real backend URL is already public.

## 5. Production smoke test

After all launch checks pass:

1. Create a small real order using a controlled customer account.
2. Pay the smallest appropriate real amount/product order allowed by the business setup.
3. Verify the local Selco Order moves to `PAID` only after trusted server verification.
4. Verify `paymentattempts`, `payments`, and `webhookevents` records.
5. Confirm the matching Razorpay Dashboard transaction.
6. Verify the automatic invoice.
7. Run **Check payment status** / reconciliation once.
8. Perform a controlled refund test if the client approves doing so.
9. Verify the refund record and webhook reconciliation.

Do not use a production customer transaction as the first ever integration test; Test Mode should already be fully passing.

## 6. Security rules already enforced

- client success callback is not authoritative
- captured state is required before treating the order as paid
- Razorpay checkout signature checked server-side
- webhook uses raw body + HMAC validation
- duplicate webhook IDs are stored/ignored safely
- refund lifecycle is stored separately
- API secrets remain server-side
- Test/Live key prefixes must match `RAZORPAY_MODE`

Official references:
- https://razorpay.com/docs/payments/dashboard/test-live-modes/
- https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/
- https://razorpay.com/docs/webhooks/
- https://razorpay.com/docs/webhooks/best-practices/
