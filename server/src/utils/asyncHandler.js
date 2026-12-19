// Wraps async Express route handlers so rejected promises flow into errorHandler.
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
