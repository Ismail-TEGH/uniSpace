import ApiError from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/session.js';
import { ACCESS_COOKIE } from '../constants.js';

// Only proves who is calling: checks the access cookie's signature and expiry, no database read.
// Role checks and per-university scoping are UC-04. Any failure is the same 401.
export function requireAuth(req, res, next) {
  const token = req.cookies?.[ACCESS_COOKIE.name];
  if (!token) throw new ApiError(401, 'UNAUTHORIZED', 'Please log in');
  try {
    const { sub, role, universityId } = verifyAccessToken(token);
    req.user = { id: sub, role, universityId };
  } catch {
    // jsonwebtoken says why (expired, bad signature); the client only needs to know to refresh or log in.
    throw new ApiError(401, 'UNAUTHORIZED', 'Your session has expired. Please log in');
  }
  next();
}
