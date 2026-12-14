import { Router } from 'express';
import { register, verifyOtp } from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { registerLimiter, verifyLimiter } from '../middlewares/rateLimit.middleware.js';
import { registerSchema, verifyOtpSchema } from '../validators/auth.validator.js';

const router = Router();
router.post('/register', registerLimiter, validate(registerSchema), register);
router.post('/verify-otp', verifyLimiter, validate(verifyOtpSchema), verifyOtp);

export default router;
