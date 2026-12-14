import { rateLimit } from 'express-rate-limit';
import { REGISTER_RATE_LIMIT, VERIFY_RATE_LIMIT } from '../constants.js';
import ApiError from '../utils/ApiError.js';

// Counts requests per IP in memory. Exported so tests can call limiter.resetKey(...).
// The handler passes an ApiError to next(), so a blocked request gets the same error shape as every other error.
const makeLimiter = ({ windowMinutes, max }) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.'));
    },
  });

export const registerLimiter = makeLimiter(REGISTER_RATE_LIMIT);
export const verifyLimiter = makeLimiter(VERIFY_RATE_LIMIT);
