import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { Application } from '../models/Application.js';
import { HomepageSettings } from '../models/HomepageSettings.js';
import { InvoiceSettings } from '../models/InvoiceSettings.js';
import { Setting } from '../models/Setting.js';
import { isPlaceholder, publicReadinessSummary } from '../config/env.js';

function item(name, ok, message, severity = 'warning', details = undefined) {
  return { name, ok: Boolean(ok), message, severity, ...(details !== undefined ? { details } : {}) };
}

export async function getProductionReadiness({ launch = false } = {}) {
  const environment = publicReadinessSummary({ requireLivePayments: launch });
  const [demoProducts, activeProducts, legacyCustomers, suspiciousUsers, applications, homepage, invoiceSettings, commerce] = await Promise.all([
    Product.countDocuments({ sku: /^DEMO-/i }),
    Product.countDocuments({ status: 'ACTIVE' }),
    User.countDocuments({ role: 'CUSTOMER', registrationMethod: { $ne: 'EMAIL_OTP' } }),
    User.countDocuments({ email: { $regex: /(@test\.|@example\.|\+test@|test@)/i } }),
    Application.find({ status: 'ACTIVE' }).select('name imageUrl').lean(),
    HomepageSettings.findOne({ key: 'homepage' }).lean(),
    InvoiceSettings.findOne({ key: 'GLOBAL' }).lean(),
    Setting.findOne({ key: 'commerce' }).lean()
  ]);

  const invoiceWebsite = String(invoiceSettings?.website || '').trim();
  const invoiceEmail = String(invoiceSettings?.email || '').trim();
  const dataChecks = [
    item('Active catalogue', activeProducts > 0, 'At least one active product must be available before launch.', 'error', { activeProducts }),
    item('Demo catalogue', demoProducts === 0, 'Deactivate/remove DEMO-* products before launch.', 'error', { demoProducts }),
    item('Invoice website', Boolean(invoiceWebsite) && !isPlaceholder(invoiceWebsite), 'Set the real company website in Invoice Settings.', 'warning'),
    item('Invoice email', Boolean(invoiceEmail) && !isPlaceholder(invoiceEmail), 'Set the real company email in Invoice Settings.', 'warning'),
    item('Commerce seller state', Boolean(String(commerce?.value?.sellerState || '').trim()), 'Set the seller state/GST configuration in Admin Settings.', 'error'),
    item('Order notification email', Boolean(String(commerce?.value?.orderNotificationEmail || process.env.ORDER_NOTIFICATION_EMAIL || '').trim()), 'Set the seller email that should receive new-order notifications.', 'error'),
    item('Homepage hero media', Boolean(homepage?.heroVideo?.url || homepage?.heroPoster?.url), 'Upload a real hero video or poster image.', 'warning'),
    item('Application images', applications.length > 0 && applications.every((entry) => Boolean(entry.imageUrl)), 'Add cover images to every active application.', 'warning', { missing: applications.filter((entry) => !entry.imageUrl).map((entry) => entry.name) }),
    item('Legacy customer accounts', legacyCustomers === 0, 'Legacy pre-OTP customer accounts still exist. Keep only intentional real accounts before launch.', 'warning', { legacyCustomers }),
    item('Test-like accounts', suspiciousUsers === 0, 'Review test/example accounts before production launch.', 'warning', { suspiciousUsers })
  ];

  const allChecks = [...environment.checks, ...dataChecks];
  const errors = allChecks.filter((entry) => entry.severity === 'error' && !entry.ok);
  const warnings = allChecks.filter((entry) => entry.severity !== 'error' && !entry.ok);
  return {
    ready: errors.length === 0,
    launchReady: errors.length === 0 && warnings.length === 0,
    environment: { stage: environment.stage, paymentFlow: environment.paymentFlow, razorpayMode: environment.razorpayMode, emailProvider: environment.emailProvider },
    checks: allChecks,
    summary: { errors: errors.length, warnings: warnings.length }
  };
}
