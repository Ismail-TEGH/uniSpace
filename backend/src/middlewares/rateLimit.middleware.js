import { rateLimit } from 'express-rate-limit';
import {
  CATALOG_CREATE_RATE_LIMIT,
  CHANGE_IP_RATE_LIMIT,
  CHANGE_USER_RATE_LIMIT,
  FORGOT_COOLDOWN_LIMIT,
  FORGOT_HOURLY_LIMIT,
  FORGOT_IP_RATE_LIMIT,
  LOGIN_EMAIL_RATE_LIMIT,
  LOGIN_IP_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
  RESEND_COOLDOWN_LIMIT,
  RESET_IP_RATE_LIMIT,
  RESEND_HOURLY_LIMIT,
  RESEND_IP_RATE_LIMIT,
  VERIFY_RATE_LIMIT,
} from '../constants.js';
import ApiError from '../utils/ApiError.js';

// Counts requests in memory (per IP unless a keyGenerator is given). Exported so tests can call limiter.resetKey(...).
// The handler passes an ApiError to next(), so a blocked request gets the same error shape as every other error.
const makeLimiter = ({ windowMinutes, max }, keyGenerator) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...(keyGenerator && { keyGenerator }),
    handler: (req, res, next) => {
      next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.'));
    },
  });

// The email limiters must run after validate(), which has already trimmed and lower-cased req.body.email.
const byEmail = (req) => req.body.email;

export const registerLimiter = makeLimiter(REGISTER_RATE_LIMIT);
export const verifyLimiter = makeLimiter(VERIFY_RATE_LIMIT);
export const resendIpLimiter = makeLimiter(RESEND_IP_RATE_LIMIT);
export const resendCooldownLimiter = makeLimiter(RESEND_COOLDOWN_LIMIT, byEmail);
export const resendHourlyLimiter = makeLimiter(RESEND_HOURLY_LIMIT, byEmail);
export const forgotIpLimiter = makeLimiter(FORGOT_IP_RATE_LIMIT);
export const forgotCooldownLimiter = makeLimiter(FORGOT_COOLDOWN_LIMIT, byEmail);
export const forgotHourlyLimiter = makeLimiter(FORGOT_HOURLY_LIMIT, byEmail);
export const resetIpLimiter = makeLimiter(RESET_IP_RATE_LIMIT);
export const changeIpLimiter = makeLimiter(CHANGE_IP_RATE_LIMIT);
// Must run after requireAuth, which sets req.user.
export const changeUserLimiter = makeLimiter(CHANGE_USER_RATE_LIMIT, (req) => req.user.id);
export const loginIpLimiter = makeLimiter(LOGIN_IP_RATE_LIMIT);
export const loginEmailLimiter = makeLimiter(LOGIN_EMAIL_RATE_LIMIT, byEmail);
// Must run after requireAuth. One counter per student for catalogue creates (skills and courses together).
export const catalogCreateLimiter = makeLimiter(CATALOG_CREATE_RATE_LIMIT, (req) => req.user.id);
