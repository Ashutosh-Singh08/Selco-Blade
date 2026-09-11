# Selco Production Deployment Guide

## Recommended production shape

```text
Browser
  ↓ HTTPS
Frontend / CDN
  ↓ /api (preferred same-site proxy) or exact allowed HTTPS API origin
Node/Express API
  ├── MongoDB Atlas
  ├── Cloudinary
  ├── Resend
  └── Cloudinary / external media
```

M12 does not hard-code a hosting company because the client has not chosen one.

## 1. Prepare final business data

From `server/` first run the safe dry-run:

```bash
npm run sanitize:production-data
```

Review the output. To apply only the safe automated cleanup:

```bash
npm run sanitize:production-data -- --apply
```

This deactivates `DEMO-*` products and clears known placeholder invoice website/email values. Test-like user accounts are **listed only**, never deleted automatically. Review/deactivate them from Admin.

Then in Admin:

- set real website + business email in Invoice Settings
- confirm company address/GSTIN/Udyam/bank details
- confirm seller state and GST settings
- confirm real shipping rules
- upload the final hero video/poster
- ensure each active Application has a real image
- remove/deactivate test staff/customer accounts
- confirm catalogue prices/MOQs/specifications with the client

## 2. Production environment

Use `server/.env.example` as the field list but configure values in the host secret manager rather than committing `.env`.

Key production settings:

```env
NODE_ENV=production
DEPLOYMENT_STAGE=production
CLIENT_ORIGIN=https://YOUR_FRONTEND_DOMAIN

MONGODB_URI=...
JWT_SECRET=...
OTP_SECRET=...

AUTH_COOKIE_SECURE=true
AUTH_COOKIE_SAME_SITE=lax

EMAIL_PROVIDER=resend
RESEND_API_KEY=...
EMAIL_FROM=Selco Blade Industries <no-reply@YOUR_DOMAIN>

PAYMENT_FLOW=manual_confirmation
ORDER_NOTIFICATION_EMAIL=orders@YOUR_DOMAIN

# Razorpay variables are not required while manual_confirmation is active.

CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

Generate independent JWT/OTP secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run it twice. Do not reuse the same secret.

### Cookie/domain note

The simplest deployment is same-site frontend/API routing (`VITE_API_BASE_URL=/api`). If frontend and API are on materially different sites and cookies must cross sites, use `AUTH_COOKIE_SAME_SITE=none` together with `AUTH_COOKIE_SECURE=true`, and set `CLIENT_ORIGIN` to the exact frontend HTTPS origin. Prefer same-site subdomains/reverse proxy when possible.

## 3. Build

Use a current Node 22 LTS runtime (Node 20+ compatible with the stack; use the version supported by your Vite deployment).

```bash
npm install
npm test
npm run build
```

Frontend build output is `client/dist`.

## 4. Readiness gates

With the production DB/environment selected:

```bash
npm run check:production
npm run check:launch
```

Do not launch while `check:launch` fails.

The same checks are visible to `SUPER_ADMIN` in Admin → Settings & Staff → Production Readiness. The panel does not return secret values.

## 5. Deploy API

Start command:

```bash
npm run start
```

Health endpoints:

- `/api/health/live`
- `/api/health/ready`
- `/api/health`

Configure the platform to send termination signals and allow graceful shutdown.

## 6. Deploy frontend

Build with:

```env
VITE_API_BASE_URL=/api
```

when using a same-origin proxy. If using a separate API origin, set the full HTTPS API base URL supported by the frontend configuration and ensure backend `CLIENT_ORIGIN` exactly allows the frontend.

## 7. Configure external production services

- Resend: verified real sending domain + sending-only key.
- Cloudinary: production account credentials.
- Payments: `PAYMENT_FLOW=manual_confirmation`; seller confirms Payment Received or Pay Later from the Order Desk.
- MongoDB Atlas: production access rules and tested backup/restore policy.

See `EMAIL_OTP_SETUP.md`, `M12_1_MANUAL_ORDER_FLOW_VERIFICATION.md`, and `BACKUP_RECOVERY.md`. `RAZORPAY_LIVE_SETUP.md` is retained only for a future gateway reactivation.

## 8. Final smoke test

Use separate CUSTOMER / SALES / PRODUCTION / ACCOUNTS / SHIPPING / SUPER_ADMIN test identities and validate:

- customer OTP registration
- logout → password-only customer login
- forgot-password OTP
- product catalogue and media
- quote request/review/accept
- cart/checkout
- place order → seller notification → Payment Received / Pay Later / Reject
- automatic invoice
- manufacturing approval/QC
- partial/full shipments
- staff RBAC
- manual invoice
- admin audit log

Deactivate production test identities after approval.
