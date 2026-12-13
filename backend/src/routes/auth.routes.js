import { Router } from 'express';
import { register } from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { registerLimiter } from '../middlewares/rateLimit.middleware.js';
import { registerSchema } from '../validators/auth.validator.js';

const router = Router();
router.post('/register', registerLimiter, validate(registerSchema), register);

export default router;
