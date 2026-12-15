import { z } from 'zod';
import ApiError from '../utils/ApiError.js';

// validate(schema) checks req.body. On success req.body is replaced by the cleaned values
// (trimmed, lower-cased), so controllers and services never see raw input.
// On failure it throws 400 VALIDATION_ERROR with one message per field.
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const fields = {};
    for (const [name, messages] of Object.entries(z.flattenError(result.error).fieldErrors)) {
      fields[name] = messages[0];
    }
    throw new ApiError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields', fields);
  }
  req.body = result.data;
  next();
};
