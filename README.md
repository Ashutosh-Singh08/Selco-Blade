# Selco Blade Industries — Ecommerce + Operations Platform

M13–M16 storefront for [Selco Blade Industries](https://www.selcoblade.com/), retaining M12.1's **seller-confirmed manual payment flow**. See [storefront deployment and verification](STOREFRONT.md) for Vercel, search, optional WhatsApp and analytics setup.

## Launch order flow

```text
Customer cart / checkout
→ Place order
→ Payment pending
→ Seller receives order notification
→ Seller contacts customer
→ Payment Received / Pay Later / Reject
→ Confirmed orders become eligible for production
→ Manufacturing / QC
→ Shipping
```

There is **no active online payment gateway in the launch checkout**. Razorpay source is retained dormant for possible future reactivation through `PAYMENT_FLOW=razorpay`.

## Included

- public storefront, catalogue and product/application media
- customer registration with email OTP verification
- later login with email + password
- forgot-password OTP
- quotation workflow
- customer cart and GST checkout
- seller order email notification
- seller confirmation desk
- offline payment recording (UPI / bank transfer / cash / other)
- Pay Later orders and due dates
- rejection/cancellation handling
- manufacturing / QC / partial production
- shipping / partial fulfilment / tracking
- online + manual invoices with the latest confirmed Selco PDF header/layout
- role-based Admin Console and audit logs
- Cloudinary production media
- production-readiness/security tooling

## Local quick start

Preserve your working `server/.env` during upgrades.

```bash
npm install
npm run dev
```

Frontend: `http://localhost:5173`  
API: `http://localhost:5000`

Recommended local settings:

```env
PAYMENT_FLOW=manual_confirmation
EMAIL_PROVIDER=console
OTP_SECRET=<long random secret>
```

Set the seller inbox from:

```text
Admin → Staff & Settings → Commerce settings → New order notification email
```

In console email mode, the complete new-order email prints in the backend terminal.

## Verify

See:

- `M12_1_MANUAL_ORDER_FLOW_VERIFICATION.md`
- `API_MILESTONE12_1.md`
- `EMAIL_OTP_SETUP.md`
- `PRODUCTION_DEPLOYMENT.md`
- `BACKUP_RECOVERY.md`

Run:

```bash
npm test
npm run build
```

Real Resend, Cloudinary, MongoDB and any future gateway credentials must remain backend-only and are not included in this package.
