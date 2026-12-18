import ApiResponse from '../utils/ApiResponse.js';
import * as authService from '../services/auth.service.js';
import { setAuthCookies } from '../utils/session.js';

// Thin: the validator already cleaned req.body; the service holds every rule.
export const register = async (req, res) => {
  const data = await authService.register(req.body);
  res.status(201).json(new ApiResponse(201, data, 'Registered. Check your email for the code.'));
};

export const resendOtp = async (req, res) => {
  await authService.resendOtp(req.body);
  res.status(200).json(new ApiResponse(200, null, 'If the account exists, we sent a new code.'));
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

export const verifyOtp = async (req, res) => {
  const data = await authService.verifyOtp(req.body);
  res.status(200).json(new ApiResponse(200, data, 'Email verified. You can log in now.'));
};
