import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, BadRequestError, NotFoundError } from '../errors/AppError';

/** Catches requests that matched no API route. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
};

/** body-parser marks unparseable JSON bodies with this type. */
function isMalformedJson(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { type?: unknown }).type === 'entity.parse.failed'
  );
}

/**
 * The single place where errors become HTTP responses. Known AppErrors are
 * returned as-is; anything else is logged and reported as a generic 500 so
 * stack traces and internal messages never reach the client.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const appError = isMalformedJson(error)
    ? new BadRequestError('INVALID_JSON', 'Request body is not valid JSON')
    : error;

  if (appError instanceof AppError) {
    res.status(appError.status).json({
      error: {
        code: appError.code,
        message: appError.message,
        ...(appError.details && { details: appError.details }),
      },
    });
    return;
  }

  console.error('Unhandled error:', error);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};
