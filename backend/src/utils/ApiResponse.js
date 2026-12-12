// The one success shape: { statusCode, data, message, success: true }.
// Controllers use it: res.status(201).json(new ApiResponse(201, { user }, 'Registered'))
// Errors use the matching shape built in error.middleware.js.
class ApiResponse {
  constructor(statusCode, data, message = 'Success') {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400;
  }
}

export default ApiResponse;
