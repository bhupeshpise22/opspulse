import { AppError } from '../utils/AppError.js';

// Validates req.body, req.query, or req.params against a Zod schema.
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, details));
    }

    req[source] = result.data;
    return next();
  };
