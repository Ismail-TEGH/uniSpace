import ApiError from '../utils/ApiError.js';

// Every error response has this shape. Check error.code in the frontend and in tests, not message.
const errorBody = (statusCode, message, code, fields) => ({
  statusCode,
  data: null,
  message,
  success: false,
  error: fields ? { code, fields } : { code },
});

// Any request that matched no route.
export function notFound(req, res) {
  res.status(404).json(errorBody(404, 'Route not found', 'NOT_FOUND'));
}

// Express recognises an error handler by its four arguments, so keep `next` even if unused.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res
      .status(err.statusCode)
      .json(errorBody(err.statusCode, err.message, err.code, err.fields));
  }

  // Bad JSON body from the client: a 400, not a server fault.
  if (err.type === 'entity.parse.failed') {
    return res
      .status(400)
      .json(errorBody(400, 'Request body is not valid JSON', 'VALIDATION_ERROR'));
  }

  // Unexpected: log the real error for us, send a generic message to the client.
  console.error(err);
  return res.status(500).json(errorBody(500, 'Something went wrong', 'INTERNAL_ERROR'));
}
