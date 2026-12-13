import { ApiError } from '../utils/ApiError.js';
import { emailProvider, deploymentStage } from '../config/env.js';

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
}

function normalizeRecipients(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(/[;,]/);
  return [...new Set(list.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean))];
}

async function sendWithResend({ to, subject, html, text = '' }) {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || '').trim();
  const replyTo = String(process.env.EMAIL_REPLY_TO || '').trim();
  if (!apiKey || !from) throw new ApiError(503, 'Email delivery is not configured.');

  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: normalizeRecipients(to),
        subject,
        html,
        ...(text ? { text } : {}),
        ...(replyTo ? { reply_to: replyTo } : {})
      })
    });
  } catch {
    throw new ApiError(502, 'Email could not be sent. Please try again.', { provider: 'RESEND', networkError: true });
  }

  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok) {
    console.error('[email] Resend rejected message:', response.status, payload?.message || payload?.error || 'unknown error');
    throw new ApiError(502, 'Email could not be sent. Please try again.');
  }
  return { provider: 'RESEND', id: payload?.id || '' };
}

export async function sendTransactionalEmail({ to, subject, html, text = '', consoleLabel = 'EMAIL' }) {
  const recipients = normalizeRecipients(to);
  if (!recipients.length) throw new ApiError(503, 'Email recipient is not configured.');
  const provider = emailProvider();

  if (provider === 'console') {
    if (process.env.NODE_ENV === 'production' || deploymentStage() === 'production') {
      throw new ApiError(503, 'Console email delivery is disabled in production.');
    }

    console.log(`\n[email:console] ${consoleLabel}`);
    console.log(`To: ${recipients.join(', ')}`);
    console.log(`Subject: ${subject}`);
    if (text) console.log(text);
    console.log('');
    return { provider: 'CONSOLE', id: '', recipients };
  }

  if (provider === 'resend') {
    const result = await sendWithResend({ to: recipients, subject, html, text });
    return { ...result, recipients };
  }

  throw new ApiError(503, `Unsupported EMAIL_PROVIDER: ${provider}`);
}

function subjectForOtp(purpose) {
  return purpose === 'PASSWORD_RESET' ? 'Reset your Selco password' : 'Verify your Selco email address';
}

function otpHtml({ code, purpose }) {
  const heading = purpose === 'PASSWORD_RESET' ? 'Password reset verification' : 'Email verification';
  const action = purpose === 'PASSWORD_RESET' ? 'reset your password' : 'finish creating your Selco account';
  return `<!doctype html><html><body style="margin:0;background:#f3f5f6;font-family:Arial,sans-serif;color:#17384a"><div style="max-width:560px;margin:32px auto;background:#fff;border:1px solid #d8e0e3"><div style="padding:26px 30px;background:#09344e;color:#fff"><strong style="font-size:20px">Selco Blade Industries</strong></div><div style="padding:32px 30px"><h1 style="font-size:24px;margin:0 0 12px">${escapeHtml(heading)}</h1><p style="line-height:1.6;color:#566c77">Use this verification code to ${escapeHtml(action)}.</p><div style="font-size:34px;font-weight:800;letter-spacing:8px;padding:20px 0;color:#075f99">${escapeHtml(code)}</div><p style="line-height:1.6;color:#566c77">The code expires in ${Number(process.env.OTP_TTL_MINUTES || 10)} minutes. If you did not request this, you can ignore this email.</p></div></div></body></html>`;
}

export async function sendOtpEmail({ to, code, purpose }) {
  return sendTransactionalEmail({
    to,
    subject: subjectForOtp(purpose),
    html: otpHtml({ code, purpose }),
    text: `${purpose === 'PASSWORD_RESET' ? 'Password reset' : 'Email verification'} code: ${code}. It expires in ${Number(process.env.OTP_TTL_MINUTES || 10)} minutes.`,
    consoleLabel: `${purpose} OTP for ${to}: ${code}`
  });
}

function addressText(address = {}) {
  return [address.recipientName, address.companyName, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country, address.phone]
    .filter(Boolean).join('\n');
}

function orderItemsText(items = []) {
  return items.map((item, index) => {
    const specs = (item.specifications || []).map((spec) => {
      let value = spec.value;
      if (value === undefined) {
        if (spec.valueType === 'MEASUREMENT') value = `${spec.measurementValue?.amount ?? ''} ${spec.measurementValue?.unit || spec.unit || ''}`.trim();
        else if (spec.valueType === 'BOOLEAN') value = spec.booleanValue ? 'Yes' : 'No';
        else value = spec.textValue ?? spec.numberValue ?? '';
      }
      return value === '' || value == null ? '' : `${spec.name}: ${typeof value === 'object' ? JSON.stringify(value) : value}`;
    }).filter(Boolean);
    return `${index + 1}. ${item.productSnapshot?.name || 'Product'}\n   Quantity: ${item.quantity}\n   Unit price: INR ${Number(item.unitPrice || 0).toFixed(2)}\n   Line total: INR ${Number(item.lineSubtotal || 0).toFixed(2)}${specs.length ? `\n   ${specs.join(' | ')}` : ''}`;
  }).join('\n\n');
}

function orderNotificationText(order) {
  return [
    `NEW SELCO ORDER: ${order.orderNumber}`,
    '',
    `Customer: ${order.customerSnapshot?.companyName || order.customerSnapshot?.name || '-'}`,
    `Contact person: ${order.customerSnapshot?.name || '-'}`,
    `Email: ${order.customerSnapshot?.email || '-'}`,
    `Phone: ${order.customerSnapshot?.phone || '-'}`,
    `GSTIN: ${order.customerSnapshot?.gstin || '-'}`,
    '',
    'Items:',
    orderItemsText(order.items || []),
    '',
    `Subtotal: INR ${Number(order.totals?.subtotal || 0).toFixed(2)}`,
    `Shipping: INR ${Number(order.totals?.shippingCharge || 0).toFixed(2)}`,
    `Tax: INR ${Number(order.totals?.taxTotal || 0).toFixed(2)}`,
    `Order total: INR ${Number(order.totals?.grandTotal || 0).toFixed(2)}`,
    '',
    'Shipping address:',
    addressText(order.shippingAddressSnapshot),
    '',
    'Billing address:',
    addressText(order.billingAddressSnapshot),
    '',
    'Action required: contact the customer, then confirm the order in the Selco Order Desk as Payment Received, Pay Later, or Reject.'
  ].join('\n');
}

function orderNotificationHtml(order) {
  const rows = (order.items || []).map((item) => `<tr><td style="padding:10px;border-bottom:1px solid #dde4e8">${escapeHtml(item.productSnapshot?.name || 'Product')}</td><td style="padding:10px;border-bottom:1px solid #dde4e8;text-align:right">${Number(item.quantity || 0)}</td><td style="padding:10px;border-bottom:1px solid #dde4e8;text-align:right">₹${Number(item.unitPrice || 0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</td><td style="padding:10px;border-bottom:1px solid #dde4e8;text-align:right">₹${Number(item.lineSubtotal || 0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</td></tr>`).join('');
  const adminOrigin = String(process.env.CLIENT_ORIGIN || '').split(',')[0].trim();
  const adminLink = adminOrigin ? `${adminOrigin.replace(/\/$/, '')}/admin/orders` : '';
  return `<!doctype html><html><body style="margin:0;background:#f3f5f6;font-family:Arial,sans-serif;color:#17384a"><div style="max-width:760px;margin:28px auto;background:#fff;border:1px solid #d8e0e3"><div style="padding:24px 28px;background:#09344e;color:#fff"><div style="font-size:13px;letter-spacing:1.4px;opacity:.8">NEW WEBSITE ORDER</div><strong style="display:block;font-size:24px;margin-top:6px">${escapeHtml(order.orderNumber)}</strong></div><div style="padding:28px"><p style="margin-top:0;line-height:1.6">A customer has placed a new order. Payment is pending until Selco contacts the customer and confirms the commercial/payment arrangement.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:22px 0"><div><strong>Customer</strong><br>${escapeHtml(order.customerSnapshot?.companyName || order.customerSnapshot?.name || '-')}<br>${escapeHtml(order.customerSnapshot?.name || '')}</div><div><strong>Contact</strong><br>${escapeHtml(order.customerSnapshot?.phone || '-')}<br>${escapeHtml(order.customerSnapshot?.email || '-')}<br>GSTIN: ${escapeHtml(order.customerSnapshot?.gstin || '-')}</div></div><table style="width:100%;border-collapse:collapse;border:1px solid #dde4e8"><thead><tr style="background:#eef3f5"><th style="padding:10px;text-align:left">Product</th><th style="padding:10px;text-align:right">Qty</th><th style="padding:10px;text-align:right">Rate</th><th style="padding:10px;text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table><div style="text-align:right;font-size:18px;font-weight:700;margin:18px 0">Order total: ₹${Number(order.totals?.grandTotal || 0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;background:#f7f9fa;padding:18px"><div><strong>Shipping address</strong><br><span style="white-space:pre-line">${escapeHtml(addressText(order.shippingAddressSnapshot))}</span></div><div><strong>Billing address</strong><br><span style="white-space:pre-line">${escapeHtml(addressText(order.billingAddressSnapshot))}</span></div></div><p style="margin:24px 0 8px"><strong>Next:</strong> contact the customer, then choose <em>Payment Received</em>, <em>Pay Later</em>, or <em>Reject</em> in the Order Desk.</p>${adminLink ? `<p><a href="${escapeHtml(adminLink)}" style="display:inline-block;background:#087fd0;color:#fff;text-decoration:none;padding:12px 18px;font-weight:700">Open Order Desk</a></p>` : ''}</div></div></body></html>`;
}

export async function sendNewOrderNotificationEmail({ to, order }) {
  return sendTransactionalEmail({
    to,
    subject: `New Order Received — ${order.orderNumber}`,
    html: orderNotificationHtml(order),
    text: orderNotificationText(order),
    consoleLabel: `NEW ORDER ${order.orderNumber}`
  });
}
