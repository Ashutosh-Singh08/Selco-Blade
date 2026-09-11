import { User } from '../models/User.js';
import { Address } from '../models/Address.js';
import { ApiError } from '../utils/ApiError.js';
import {
  clearAuthCookie,
  createAccessToken,
  hashPassword,
  isValidGstin,
  normalizeEmail,
  normalizeGstin,
  sanitizeUser,
  setAuthCookie,
  validateEmail,
  verifyPassword
} from '../utils/auth.js';
import { consumeVerificationToken, requestEmailOtp, verifyEmailOtp } from '../services/otp.service.js';

function validateProfileInput(body, { registration = false } = {}) {
  const name = String(body.name || '').trim();
  const email = normalizeEmail(body.email);
  const phone = String(body.phone || '').trim();
  const accountType = body.accountType === 'BUSINESS' ? 'BUSINESS' : 'INDIVIDUAL';
  const companyName = String(body.companyName || '').trim();
  const gstin = normalizeGstin(body.gstin);

  if (registration && name.length < 2) throw new ApiError(400, 'Name must be at least 2 characters.');
  if (registration && !validateEmail(email)) throw new ApiError(400, 'Enter a valid email address.');
  if (phone.length > 30) throw new ApiError(400, 'Phone number is too long.');
  if (accountType === 'BUSINESS' && companyName.length < 2) throw new ApiError(400, 'Company name is required for a business account.');
  if (!isValidGstin(gstin)) throw new ApiError(400, 'Enter a valid 15-character GSTIN or leave it blank.');

  return { name, email, phone, accountType, companyName, gstin };
}

export async function register(req, res) {
  throw new ApiError(410, 'Direct registration has been replaced by email verification. Start with /api/auth/register/request-otp.');
}

export async function requestRegistrationOtp(req, res) {
  const data = await requestEmailOtp(req.body.email, 'REGISTER', req);
  res.status(202).json({ success: true, data });
}

export async function verifyRegistrationOtp(req, res) {
  const data = await verifyEmailOtp(req.body.email, 'REGISTER', req.body.otp);
  res.json({ success: true, data });
}

export async function completeRegistration(req, res) {
  const profile = validateProfileInput(req.body, { registration: true });
  const passwordHash = await hashPassword(String(req.body.password || ''));
  if (String(req.body.password || '') !== String(req.body.confirmPassword ?? req.body.password ?? '')) {
    throw new ApiError(400, 'Passwords do not match.');
  }
  const existing = await User.exists({ email: profile.email });
  if (existing) throw new ApiError(409, 'An account with this email already exists.');

  await consumeVerificationToken(profile.email, 'REGISTER', String(req.body.verificationToken || ''));
  const user = await User.create({
    ...profile,
    companyName: profile.accountType === 'BUSINESS' ? profile.companyName : '',
    gstin: profile.accountType === 'BUSINESS' ? profile.gstin : '',
    passwordHash,
    emailVerifiedAt: new Date(),
    registrationMethod: 'EMAIL_OTP',
    authVersion: 0
  });

  const token = createAccessToken(user);
  setAuthCookie(res, token);
  res.status(201).json({ success: true, data: { user: sanitizeUser(user) } });
}

export async function login(req, res) {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  if (!email || !password) throw new ApiError(400, 'Email and password are required.');

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new ApiError(401, 'Incorrect email or password.');
  }
  if (user.status !== 'ACTIVE') throw new ApiError(403, 'This account is disabled.');
  if (user.registrationMethod === 'EMAIL_OTP' && !user.emailVerifiedAt) {
    throw new ApiError(403, 'Email verification is required before this account can sign in.');
  }

  user.lastLoginAt = new Date();
  await user.save();
  const token = createAccessToken(user);
  setAuthCookie(res, token);
  res.json({ success: true, data: { user: sanitizeUser(user) } });
}

export async function requestPasswordResetOtp(req, res) {
  const data = await requestEmailOtp(req.body.email, 'PASSWORD_RESET', req);
  res.status(202).json({ success: true, data, message: 'If an account exists for this email, a verification code has been sent.' });
}

export async function verifyPasswordResetOtp(req, res) {
  const email = normalizeEmail(req.body.email);
  const existing = await User.exists({ email });
  if (!existing) throw new ApiError(400, 'Verification code is invalid or expired.');
  const data = await verifyEmailOtp(email, 'PASSWORD_RESET', req.body.otp);
  res.json({ success: true, data });
}

export async function completePasswordReset(req, res) {
  const email = normalizeEmail(req.body.email);
  const newPassword = String(req.body.newPassword || '');
  if (newPassword !== String(req.body.confirmPassword ?? newPassword)) throw new ApiError(400, 'Passwords do not match.');
  const passwordHash = await hashPassword(newPassword);
  await consumeVerificationToken(email, 'PASSWORD_RESET', String(req.body.verificationToken || ''));

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) throw new ApiError(400, 'Password reset session is invalid.');
  user.passwordHash = passwordHash;
  user.passwordChangedAt = new Date();
  user.authVersion = Number(user.authVersion || 0) + 1;
  if (!user.emailVerifiedAt) user.emailVerifiedAt = new Date();
  await user.save();
  clearAuthCookie(res);
  res.json({ success: true, message: 'Password reset. You can now sign in with your new password.' });
}

export async function logout(req, res) {
  clearAuthCookie(res);
  res.json({ success: true });
}

export async function me(req, res) {
  res.json({ success: true, data: { user: sanitizeUser(req.user) } });
}

export async function updateProfile(req, res) {
  const profile = validateProfileInput({ ...req.user.toObject(), ...req.body });
  if (req.body.email !== undefined && normalizeEmail(req.body.email) !== req.user.email) {
    throw new ApiError(400, 'Email changes require a separate verification flow and are not enabled here.');
  }

  req.user.name = profile.name || req.user.name;
  req.user.phone = profile.phone;
  req.user.accountType = profile.accountType;
  req.user.companyName = profile.accountType === 'BUSINESS' ? profile.companyName : '';
  req.user.gstin = profile.accountType === 'BUSINESS' ? profile.gstin : '';
  await req.user.save();

  res.json({ success: true, data: { user: sanitizeUser(req.user) } });
}

export async function changePassword(req, res) {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (!currentPassword || !newPassword) throw new ApiError(400, 'Current and new passwords are required.');

  const user = await User.findById(req.auth.userId).select('+passwordHash');
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ApiError(400, 'Current password is incorrect.');
  }
  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.authVersion = Number(user.authVersion || 0) + 1;
  await user.save();

  const token = createAccessToken(user);
  setAuthCookie(res, token);
  res.json({ success: true });
}

export async function accountSummary(req, res) {
  const addressCount = await Address.countDocuments({ user: req.auth.userId });
  res.json({ success: true, data: { user: sanitizeUser(req.user), addressCount } });
}
