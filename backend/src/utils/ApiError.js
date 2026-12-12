// The one error type for expected failures. Throw it from services and middlewares.
// The error middleware turns it into the standard error response (see api-contract.md).
// `code` is the stable string the frontend and the tests check, for example EMAIL_EXISTS.
class ApiError extends Error {
  constructor(statusCode, code, message, fields) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.fields = fields;
  }
}

export default ApiError;
