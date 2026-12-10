import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, BadRequestError, NotFoundError } from '../errors/AppError';

/** Catches requests that matched no API route. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
};

/**
 * body-parser (behind express.json) tags its errors with a `type`. Translate
 * the ones a client can cause into AppErrors; anything else stays unknown.
 */
function fromBodyParser(error: unknown): AppError | undefined {
  const type =
    typeof error === 'object' && error !== null ? (error as { type?: unknown }).type : undefined;
  switch (type) {
    case 'entity.parse.failed':
      return new BadRequestError('INVALID_JSON', 'Request body is not valid JSON');
    case 'entity.too.large':
      return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    default:
      return undefined;
  }
}

/**
 * The single place where errors become HTTP responses. Known AppErrors are
 * returned as-is; anything else is logged and reported as a generic 500 so
 * stack traces and internal messages never reach the client.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const appError = fromBodyParser(error) ?? error;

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
