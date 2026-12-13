import ApiResponse from '../utils/ApiResponse.js';
import * as authService from '../services/auth.service.js';

// Thin: the validator already cleaned req.body; the service holds every rule.
export const register = async (req, res) => {
  const data = await authService.register(req.body);
  res.status(201).json(new ApiResponse(201, data, 'Registered. Check your email for the code.'));
};
