import { Router } from 'express';
import { register, resendOtp, verifyOtp } from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  registerLimiter,
  resendCooldownLimiter,
  resendHourlyLimiter,
  resendIpLimiter,
  verifyLimiter,
} from '../middlewares/rateLimit.middleware.js';
import { registerSchema, resendOtpSchema, verifyOtpSchema } from '../validators/auth.validator.js';

const router = Router();
router.post('/register', registerLimiter, validate(registerSchema), register);
router.post('/verify-otp', verifyLimiter, validate(verifyOtpSchema), verifyOtp);
// Order matters: per IP first, then validate (cleans the email), then the per-email limiters.
router.post(
  '/resend-otp',
  resendIpLimiter,
  validate(resendOtpSchema),
  resendCooldownLimiter,
  resendHourlyLimiter,
  resendOtp,
);

export default router;
