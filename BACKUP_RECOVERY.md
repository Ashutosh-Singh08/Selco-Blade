# Backup & Recovery Plan — Selco

M12 does not silently enable or purchase infrastructure backups because that depends on the client's MongoDB Atlas/hosting plans. This document defines the production requirement.

## MongoDB Atlas

Before launch:

- Enable the backup option appropriate to the selected Atlas cluster/tier.
- Confirm the retention policy with the client/business owner.
- Record who has permission to restore backups.
- Perform a restore drill into a **separate temporary database/cluster** before launch.
- Never test recovery by overwriting the live database.

Data that must be protected includes customers, quotes, orders/order-items, payment attempts/payments/refunds/webhook events, manufacturing jobs, shipments, invoices/settings, products/applications and audit logs.

## Media

Production media is stored in Cloudinary, not `server/uploads/`. Keep Cloudinary account access protected and preserve `publicId` references stored with product/application/homepage media.

Local `server/uploads/` is development-only and is not a production backup strategy.

## Secrets

JWT/OTP secrets, MongoDB URI, Resend key, Cloudinary secret and Razorpay secrets belong in the hosting provider's encrypted secret/environment manager. Do not put `.env` into Git or the downloadable public frontend.

Keep an owner-controlled record of which production services/accounts are used and how access can be recovered. Do not store raw secret values inside this repository.

## Payment recovery

Razorpay remains an external source of payment truth. After a database restore, use Selco's payment reconciliation paths to compare/recover payment/refund state rather than inventing payment outcomes.

## Incident restore outline

1. Freeze risky admin changes if possible.
2. Identify the recovery point and incident scope.
3. Restore Atlas data to a separate target.
4. Validate order/payment/invoice counts and referential integrity.
5. Reconcile payments/refunds with Razorpay for the affected period.
6. Verify Cloudinary media links.
7. Switch application configuration to the recovered database only after validation.
8. Run `npm run check:production` and critical smoke tests.
9. Document the incident and recovery timestamp.
