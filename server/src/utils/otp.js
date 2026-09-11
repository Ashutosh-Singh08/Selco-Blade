import crypto from 'node:crypto';

function secret() {
  const value = String(process.env.OTP_SECRET || (process.env.NODE_ENV === 'production' ? '' : process.env.JWT_SECRET || 'selco-development-otp-secret-change-me'));
  if (!value) throw new Error('OTP_SECRET is required.');
  return value;
}

export function generateOtpCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

export function hashOtp(email, purpose, code) {
  return crypto.createHmac('sha256', secret()).update(`${String(email).toLowerCase()}|${purpose}|${String(code)}`).digest('hex');
}

export function verifyOtpHash(email, purpose, code, storedHash) {
  try {
    const expected = Buffer.from(String(storedHash || ''), 'hex');
    const actual = Buffer.from(hashOtp(email, purpose, code), 'hex');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createCompletionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashCompletionToken(token) {
  return crypto.createHmac('sha256', secret()).update(`completion|${String(token)}`).digest('hex');
}
