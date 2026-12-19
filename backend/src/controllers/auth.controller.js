import ApiResponse from '../utils/ApiResponse.js';
import * as authService from '../services/auth.service.js';
import { clearAuthCookies, setAuthCookies } from '../utils/session.js';
import { REFRESH_COOKIE } from '../constants.js';
import ApiError from '../utils/ApiError.js';

// Thin: the validator already cleaned req.body; the service holds every rule.
export const register = async (req, res) => {
  const data = await authService.register(req.body);
  res.status(201).json(new ApiResponse(201, data, 'Registered. Check your email for the code.'));
};

export const resendOtp = async (req, res) => {
  await authService.resendOtp(req.body);
  res.status(200).json(new ApiResponse(200, null, 'If the account exists, we sent a new code.'));
};

export const forgotPassword = async (req, res) => {
  await authService.forgotPassword(req.body);
  res.status(200).json(new ApiResponse(200, null, 'If the account exists, we sent a code.'));
};

// No cookie: after a reset the student goes to login (spec Decisions).
export const resetPassword = async (req, res) => {
  await authService.resetPassword(req.body);
  res
    .status(200)
    .json(new ApiResponse(200, null, 'Password changed. Log in with your new password.'));
};

// This device stays signed in: cookies are re-issued with the new token_version, other devices are signed out.
export const changePassword = async (req, res) => {
  const user = await authService.changePassword(req.user.id, req.body);
  setAuthCookies(res, user);
  res.status(200).json(new ApiResponse(200, null, 'Password changed.'));
};

// The service returns the user (with tokenVersion); only the safe fields go in the body, the tokens only in cookies.
export const login = async (req, res) => {
  const user = await authService.login(req.body);
  setAuthCookies(res, user);
  const { id, fullName, email, role, universityId } = user;
  res
    .status(200)
    .json(
      new ApiResponse(200, { user: { id, fullName, email, role, universityId } }, 'Logged in.'),
    );
};

export const refresh = async (req, res) => {
  let user;
  try {
    user = await authService.refresh(req.cookies?.[REFRESH_COOKIE.name]);
  } catch (err) {
    // Only a real "session refused" answer (401 or 403) clears the cookies. A database or other server
    // error says nothing about the session, so a valid session keeps its cookies. The error always rethrows.
    if (err instanceof ApiError && (err.statusCode === 401 || err.statusCode === 403)) {
      clearAuthCookies(res);
    }
    throw err;
  }
  setAuthCookies(res, user);
  res.status(200).json(new ApiResponse(200, null, 'Session refreshed.'));
};

export const logout = async (req, res) => {
  // Cookies are cleared first: if the version increment fails (database error), the error still reaches
  // the client as a 500, but the browser has already lost its cookies, so the student is signed out here.
  clearAuthCookies(res);
  await authService.logout(req.cookies?.[REFRESH_COOKIE.name]);
  res.status(200).json(new ApiResponse(200, null, 'Logged out.'));
};

export const me = async (req, res) => {
  const data = await authService.getMe(req.user.id);
  res.status(200).json(new ApiResponse(200, data, 'OK'));
};

// Same as login: cookies only after the service committed and returned the user; the body has no token.
export const verifyOtp = async (req, res) => {
  const user = await authService.verifyOtp(req.body);
  setAuthCookies(res, user);
  const { id, fullName, email, role, universityId } = user;
  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { user: { id, fullName, email, role, universityId } },
        'Email verified. You are signed in.',
      ),
    );
};
