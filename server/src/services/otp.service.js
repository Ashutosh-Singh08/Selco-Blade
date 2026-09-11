import crypto from 'node:crypto';
import { EmailOtpChallenge } from '../models/EmailOtpChallenge.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { normalizeEmail, validateEmail } from '../utils/auth.js';
import { createCompletionToken, generateOtpCode, hashCompletionToken, hashOtp, verifyOtpHash } from '../utils/otp.js';
import { sendOtpEmail } from './email.service.js';

function numericEnv(name, fallback, min, max) {
  const value = Number(process.env[name] || fallback);
  return Math.min(Math.max(Number.isFinite(value) ? value : fallback, min), max);
}

const ttlMinutes = () => numericEnv('OTP_TTL_MINUTES', 10, 3, 30);
const cooldownSeconds = () => numericEnv('OTP_RESEND_COOLDOWN_SECONDS', 60, 30, 300);
const maxAttempts = () => numericEnv('OTP_MAX_ATTEMPTS', 5, 3, 10);
const maxPerHour = () => numericEnv('OTP_MAX_SENDS_PER_HOUR', 5, 2, 10);

function ipHash(req) {
  const ip = String(req?.ip || req?.socket?.remoteAddress || 'unknown');
  return crypto.createHash('sha256').update(ip).digest('hex');
}

async function validatePurposeEligibility(email, purpose) {
  const user = await User.findOne({ email }).select('_id role status').lean();
  if (purpose === 'REGISTER' && user) throw new ApiError(409, 'An account with this email already exists. Sign in instead.');
  if (purpose === 'PASSWORD_RESET') return { eligible: Boolean(user), user };
  return { eligible: true, user };
}

export async function requestEmailOtp(rawEmail, purpose, req) {
  const email = normalizeEmail(rawEmail);
  if (!validateEmail(email)) throw new ApiError(400, 'Enter a valid email address.');
  const eligibility = await validatePurposeEligibility(email, purpose);

  // Password-reset requests deliberately do not reveal whether an account exists.
  if (purpose === 'PASSWORD_RESET' && !eligibility.eligible) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    return { sent: true, resendAfterSeconds: cooldownSeconds() };
  }

  const now = new Date();
  const latest = await EmailOtpChallenge.findOne({ email, purpose, completedAt: null }).sort({ createdAt: -1 }).lean();
  if (latest?.resendAvailableAt && new Date(latest.resendAvailableAt) > now) {
    const retryAfterSeconds = Math.max(Math.ceil((new Date(latest.resendAvailableAt).getTime() - now.getTime()) / 1000), 1);
    throw new ApiError(429, `Wait ${retryAfterSeconds} seconds before requesting another code.`, { retryAfterSeconds });
  }

  const hourAgo = new Date(now.getTime() - 60 * 60_000);
  const sentInWindow = await EmailOtpChallenge.countDocuments({ email, purpose, createdAt: { $gte: hourAgo } });
  if (sentInWindow >= maxPerHour()) throw new ApiError(429, 'Too many verification codes were requested for this email. Try again later.');

  const code = generateOtpCode();
  const challenge = await EmailOtpChallenge.create({
    email,
    purpose,
    otpHash: hashOtp(email, purpose, code),
    otpExpiresAt: new Date(now.getTime() + ttlMinutes() * 60_000),
    maxAttempts: maxAttempts(),
    resendAvailableAt: new Date(now.getTime() + cooldownSeconds() * 1000),
    requestedIpHash: ipHash(req),
    deleteAt: new Date(now.getTime() + 24 * 60 * 60_000)
  });

  try {
    await sendOtpEmail({ to: email, code, purpose });
  } catch (error) {
    await EmailOtpChallenge.deleteOne({ _id: challenge._id }).catch(() => {});
    throw error;
  }
  return { sent: true, resendAfterSeconds: cooldownSeconds(), expiresInMinutes: ttlMinutes() };
}

export async function verifyEmailOtp(rawEmail, purpose, rawCode) {
  const email = normalizeEmail(rawEmail);
  const code = String(rawCode || '').trim();
  if (!validateEmail(email) || !/^\d{6}$/.test(code)) throw new ApiError(400, 'Enter the 6-digit verification code.');

  const challenge = await EmailOtpChallenge.findOne({ email, purpose, completedAt: null }).sort({ createdAt: -1 }).select('+otpHash +completionTokenHash');
  if (!challenge || challenge.verifiedAt || challenge.otpExpiresAt <= new Date()) throw new ApiError(400, 'Verification code is invalid or expired. Request a new code.');
  if (challenge.attempts >= challenge.maxAttempts) throw new ApiError(429, 'Too many incorrect attempts. Request a new verification code.');

  if (!verifyOtpHash(email, purpose, code, challenge.otpHash)) {
    challenge.attempts += 1;
    await challenge.save();
    const remaining = Math.max(challenge.maxAttempts - challenge.attempts, 0);
    throw new ApiError(400, remaining ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` : 'Too many incorrect attempts. Request a new verification code.');
  }

  const token = createCompletionToken();
  challenge.verifiedAt = new Date();
  challenge.completionTokenHash = hashCompletionToken(token);
  challenge.completionExpiresAt = new Date(Date.now() + 15 * 60_000);
  challenge.otpHash = hashOtp(email, purpose, generateOtpCode()); // invalidate the submitted code immediately
  await challenge.save();
  return { verificationToken: token, expiresInMinutes: 15 };
}

export async function consumeVerificationToken(rawEmail, purpose, token) {
  const email = normalizeEmail(rawEmail);
  const tokenHash = hashCompletionToken(token);
  const challenge = await EmailOtpChallenge.findOneAndUpdate({
    email,
    purpose,
    completionTokenHash: tokenHash,
    verifiedAt: { $ne: null },
    completedAt: null,
    completionExpiresAt: { $gt: new Date() }
  }, { $set: { completedAt: new Date() } }, { new: true }).select('+completionTokenHash');
  if (!challenge) throw new ApiError(400, 'Verification session is invalid or expired. Start again.');
  return challenge;
}
