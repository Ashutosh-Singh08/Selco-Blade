import { Router } from 'express';
import {
  accountSummary,
  changePassword,
  completePasswordReset,
  completeRegistration,
  login,
  logout,
  me,
  requestPasswordResetOtp,
  requestRegistrationOtp,
  updateProfile,
  verifyPasswordResetOtp,
  verifyRegistrationOtp
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter, otpRequestLimiter, otpVerifyLimiter } from '../middleware/rateLimit.js';

const router = Router();
router.post('/register/request-otp', otpRequestLimiter, requestRegistrationOtp);
router.post('/register/verify-otp', otpVerifyLimiter, verifyRegistrationOtp);
router.post('/register/complete', otpVerifyLimiter, completeRegistration);
router.post('/login', loginLimiter, login);
router.post('/password-reset/request-otp', otpRequestLimiter, requestPasswordResetOtp);
router.post('/password-reset/verify-otp', otpVerifyLimiter, verifyPasswordResetOtp);
router.post('/password-reset/complete', otpVerifyLimiter, completePasswordReset);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
router.get('/summary', requireAuth, accountSummary);
router.patch('/profile', requireAuth, updateProfile);
router.patch('/password', requireAuth, loginLimiter, changePassword);
export default router;
