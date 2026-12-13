import { rateLimit } from 'express-rate-limit';
import { REGISTER_RATE_LIMIT } from '../constants.js';
import ApiError from '../utils/ApiError.js';

// Counts requests per IP in memory. Exported so tests can call registerLimiter.resetKey(...).
// The handler passes an ApiError to next(), so a blocked request gets the same error shape as every other error.
export const registerLimiter = rateLimit({
  windowMs: REGISTER_RATE_LIMIT.windowMinutes * 60 * 1000,
  limit: REGISTER_RATE_LIMIT.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.'));
  },
});
