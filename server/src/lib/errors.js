/** An error that is safe to show to the user. */
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status; this.code = code; this.details = details;
  }
}
export const badRequest = (message, code = 'BAD_REQUEST', details) => new ApiError(400, code, message, details);
export const unauthorized = (message = 'Please sign in.') => new ApiError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'You do not have access to this.', code = 'FORBIDDEN') => new ApiError(403, code, message);
export const notFound = (what = 'Page') => new ApiError(404, 'NOT_FOUND', `${what} not found.`);
export const conflict = (message, code = 'CONFLICT') => new ApiError(409, code, message);
export const isDuplicate = (err) => err?.code === 11000;
