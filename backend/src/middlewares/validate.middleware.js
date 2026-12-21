import { z } from 'zod';
import ApiError from '../utils/ApiError.js';

// validate(schema) checks req.body (or req.query with validate(schema, 'query')). On success it is
// replaced by the cleaned values (trimmed, lower-cased), so controllers and services never see raw input.
// On failure it throws 400 VALIDATION_ERROR with one message per field.
export const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const fields = {};
      for (const [name, messages] of Object.entries(z.flattenError(result.error).fieldErrors)) {
        fields[name] = messages[0];
      }
      throw new ApiError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields', fields);
    }
    // Express 5 makes req.query a read-only getter, so it is redefined instead of assigned.
    if (source === 'query') {
      Object.defineProperty(req, 'query', {
        value: result.data,
        writable: true,
        configurable: true,
      });
    } else {
      req[source] = result.data;
    }
    next();
  };
