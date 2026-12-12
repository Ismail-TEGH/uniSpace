import ApiResponse from '../utils/ApiResponse.js';

// A controller is thin: read the request, call a service, send an ApiResponse.
// This one needs no service. It makes no database query, so Neon is free to sleep when idle.
// Express 5 forwards errors from async handlers to the error middleware by itself.
export const healthcheck = (req, res) => {
  res.status(200).json(new ApiResponse(200, { status: 'ok' }, 'OK'));
};
