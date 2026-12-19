import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  me,
  refresh,
  register,
  resendOtp,
  resetPassword,
  verifyOtp,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  changeIpLimiter,
  changeUserLimiter,
  forgotCooldownLimiter,
  forgotHourlyLimiter,
  forgotIpLimiter,
  loginEmailLimiter,
  loginIpLimiter,
  registerLimiter,
  resendCooldownLimiter,
  resendHourlyLimiter,
  resendIpLimiter,
  resetIpLimiter,
  verifyLimiter,
} from '../middlewares/rateLimit.middleware.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from '../validators/auth.validator.js';

const router = Router();
router.post('/register', registerLimiter, validate(registerSchema), register);
router.post('/verify-otp', verifyLimiter, validate(verifyOtpSchema), verifyOtp);
router.post('/login', loginIpLimiter, validate(loginSchema), loginEmailLimiter, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
// Order matters: per IP first, then validate (cleans the email), then the per-email limiters.
router.post(
  '/resend-otp',
  resendIpLimiter,
  validate(resendOtpSchema),
  resendCooldownLimiter,
  resendHourlyLimiter,
  resendOtp,
);

router.post(
  '/forgot-password',
  forgotIpLimiter,
  validate(forgotPasswordSchema),
  forgotCooldownLimiter,
  forgotHourlyLimiter,
  forgotPassword,
);

router.post('/reset-password', resetIpLimiter, validate(resetPasswordSchema), resetPassword);

// Order matters: IP limit, then auth (sets req.user), then validate, then the per-user limit.
router.post(
  '/change-password',
  changeIpLimiter,
  requireAuth,
  validate(changePasswordSchema),
  changeUserLimiter,
  changePassword,
);

export default router;
