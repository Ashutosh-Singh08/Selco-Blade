const PLACEHOLDER_PATTERNS = [
  /replace[_ -]?me/i,
  /example\.com/i,
  /yourdomain/i,
  /changeme/i,
  /000000/i
];

export function isPlaceholder(value) {
  const text = String(value || '').trim();
  return Boolean(text && PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(text)));
}

export function clientOrigins() {
  const raw = String(process.env.CLIENT_ORIGIN || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173'));
  return raw.split(',').map((value) => value.trim()).filter(Boolean);
}

export function deploymentStage() {
  return String(process.env.DEPLOYMENT_STAGE || (process.env.NODE_ENV === 'production' ? 'staging' : 'development')).trim().toLowerCase();
}

export function razorpayMode() {
  const explicit = String(process.env.RAZORPAY_MODE || '').trim().toLowerCase();
  if (['test', 'live'].includes(explicit)) return explicit;
  return String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_') ? 'live' : 'test';
}

export function paymentFlow() {
  const value = String(process.env.PAYMENT_FLOW || 'manual_confirmation').trim().toLowerCase();
  return value === 'razorpay' ? 'razorpay' : 'manual_confirmation';
}

export function emailProvider() {
  const isProdRuntime = process.env.NODE_ENV === 'production' || deploymentStage() === 'production';
  return String(
    process.env.EMAIL_PROVIDER ||
    (isProdRuntime ? 'resend' : 'console')
  ).trim().toLowerCase();
}

function check(name, ok, message, severity = 'error') {
  return { name, ok: Boolean(ok), message, severity };
}

function nonPlaceholder(value) {
  const text = String(value || '').trim();
  return Boolean(text && !isPlaceholder(text));
}

function httpsOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname);
  } catch {
    return false;
  }
}

export function environmentChecks({ requireLivePayments = deploymentStage() === 'production' } = {}) {
  const origins = clientOrigins();
  const jwt = String(process.env.JWT_SECRET || '');
  const otp = String(process.env.OTP_SECRET || '');
  const provider = emailProvider();
  const flow = paymentFlow();
  const paymentMode = razorpayMode();
  const keyId = String(process.env.RAZORPAY_KEY_ID || '');
  const gatewayEnabled = flow === 'razorpay';

  const checks = [
    check('MongoDB', nonPlaceholder(process.env.MONGODB_URI), 'Set a real MONGODB_URI.'),
    check('Client origin', origins.length > 0 && origins.every(httpsOrigin), 'CLIENT_ORIGIN must contain the deployed HTTPS frontend origin(s).'),
    check('JWT secret', jwt.length >= 32 && !isPlaceholder(jwt), 'JWT_SECRET must be a non-placeholder secret of at least 32 characters.'),
    check('OTP secret', otp.length >= 32 && !isPlaceholder(otp), 'OTP_SECRET must be a separate non-placeholder secret of at least 32 characters.'),
    check('Email provider', provider === 'resend' || (provider === 'console' && process.env.NODE_ENV !== 'production' && deploymentStage() !== 'production'), 'Use EMAIL_PROVIDER=resend in production.'),
    check('Resend API key', provider !== 'resend' || nonPlaceholder(process.env.RESEND_API_KEY), 'Set RESEND_API_KEY for real email delivery.'),
    check('Email sender', provider !== 'resend' || (nonPlaceholder(process.env.EMAIL_FROM) && String(process.env.EMAIL_FROM).includes('@')), 'Set EMAIL_FROM to a verified sender on your email domain.'),
    check('Cloudinary', [process.env.CLOUDINARY_CLOUD_NAME, process.env.CLOUDINARY_API_KEY, process.env.CLOUDINARY_API_SECRET].every(nonPlaceholder), 'Configure Cloudinary for production media storage.'),
    check('Payment flow', ['manual_confirmation', 'razorpay'].includes(flow), 'PAYMENT_FLOW must be manual_confirmation or razorpay.'),
    check('Cookie policy', ['lax', 'strict', 'none'].includes(String(process.env.AUTH_COOKIE_SAME_SITE || 'lax').toLowerCase()), 'AUTH_COOKIE_SAME_SITE must be lax, strict or none.'),
    check('Production cookie security', deploymentStage() !== 'production' || String(process.env.AUTH_COOKIE_SECURE || 'true').toLowerCase() !== 'false', 'Production authentication cookies must be Secure.')
  ];

  if (gatewayEnabled) {
    checks.splice(9, 0,
      check('Razorpay key id', nonPlaceholder(keyId) && (paymentMode === 'live' ? keyId.startsWith('rzp_live_') : keyId.startsWith('rzp_test_')), `RAZORPAY_KEY_ID must match RAZORPAY_MODE=${paymentMode}.`),
      check('Razorpay secret', nonPlaceholder(process.env.RAZORPAY_KEY_SECRET), 'Set RAZORPAY_KEY_SECRET only on the backend.'),
      check('Razorpay webhook secret', nonPlaceholder(process.env.RAZORPAY_WEBHOOK_SECRET), 'Set the same webhook secret in Razorpay and the backend.'),
      check('Live Razorpay mode', !requireLivePayments || paymentMode === 'live', 'Production launch with Razorpay requires RAZORPAY_MODE=live and Live API keys.')
    );
  }

  return checks;
}

export function publicReadinessSummary({ requireLivePayments = deploymentStage() === 'production' } = {}) {
  const checks = environmentChecks({ requireLivePayments });
  return {
    stage: deploymentStage(),
    paymentFlow: paymentFlow(),
    razorpayMode: razorpayMode(),
    emailProvider: emailProvider(),
    checks,
    ready: checks.filter((item) => item.severity === 'error').every((item) => item.ok)
  };
}

export function assertStartupEnvironment() {
  if (process.env.NODE_ENV !== 'production') return;
  const summary = publicReadinessSummary({ requireLivePayments: deploymentStage() === 'production' });
  const failures = summary.checks.filter((item) => !item.ok && item.severity === 'error');
  if (failures.length) {
    const details = failures.map((item) => `- ${item.name}: ${item.message}`).join('\n');
    throw new Error(`Production environment is incomplete:\n${details}`);
  }
}
