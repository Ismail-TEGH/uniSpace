// Signs the session tokens and sets or clears the two auth cookies. Login uses it now;
// refresh, logout and verify-otp reuse it, so the cookie rules live in one place.
import jwt from 'jsonwebtoken';
import {
  ACCESS_COOKIE,
  ACCESS_TOKEN_MINUTES,
  JWT_ALGORITHM,
  REFRESH_COOKIE,
  REFRESH_TOKEN_DAYS,
} from '../constants.js';

const secret = (name) => {
  if (!process.env[name]) throw new Error(`${name} is not set`);
  return process.env[name];
};

// universityId comes from the database row, never from the request. It is null for the admin.
export const signAccessToken = (user) =>
  jwt.sign(
    { sub: user.id, role: user.role, universityId: user.universityId },
    secret('JWT_ACCESS_SECRET'),
    { algorithm: JWT_ALGORITHM, expiresIn: `${ACCESS_TOKEN_MINUTES}m` },
  );

// "tv" is the user's token_version: raising it in the database ends every older refresh token.
export const signRefreshToken = (user) =>
  jwt.sign({ sub: user.id, tv: user.tokenVersion }, secret('JWT_REFRESH_SECRET'), {
    algorithm: JWT_ALGORITHM,
    expiresIn: `${REFRESH_TOKEN_DAYS}d`,
  });

// Pinning the algorithm stops a token signed with another one (or "none") from being accepted.
export const verifyAccessToken = (token) =>
  jwt.verify(token, secret('JWT_ACCESS_SECRET'), { algorithms: [JWT_ALGORITHM] });
// Logout passes { ignoreExpiration: true } so an old session can still sign out; the signature is always checked.
export const verifyRefreshToken = (token, options = {}) =>
  jwt.verify(token, secret('JWT_REFRESH_SECRET'), { algorithms: [JWT_ALGORITHM], ...options });

// httpOnly: JavaScript cannot read it. lax: not sent on cross-site POSTs. secure: HTTPS only in production.
const cookieOptions = (path) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path,
});

export function setAuthCookies(res, user) {
  res.cookie(ACCESS_COOKIE.name, signAccessToken(user), {
    ...cookieOptions(ACCESS_COOKIE.path),
    maxAge: ACCESS_TOKEN_MINUTES * 60 * 1000,
  });
  res.cookie(REFRESH_COOKIE.name, signRefreshToken(user), {
    ...cookieOptions(REFRESH_COOKIE.path),
    maxAge: REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
  });
}

// Clearing needs the same name and path (and flags) that set the cookie.
export function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE.name, cookieOptions(ACCESS_COOKIE.path));
  res.clearCookie(REFRESH_COOKIE.name, cookieOptions(REFRESH_COOKIE.path));
}
