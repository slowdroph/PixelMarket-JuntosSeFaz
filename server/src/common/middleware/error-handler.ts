import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, toErrorResponseBody } from '../errors.js';

interface ClientHttpError {
  readonly status: number;
  readonly type?: string;
}

const CLIENT_ERROR_DETAILS: Record<string, { code: string; message: string }> = {
  'entity.parse.failed': {
    code: 'INVALID_JSON',
    message: 'Request body contains invalid JSON.',
  },
  'entity.too.large': {
    code: 'PAYLOAD_TOO_LARGE',
    message: 'Request body is too large.',
  },
};

function readClientHttpError(error: unknown): ClientHttpError | null {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return null;
  }

  const { status } = error;

  if (typeof status !== 'number' || status < 400 || status >= 500) {
    return null;
  }

  if ('type' in error && typeof error.type === 'string') {
    return { status, type: error.type };
  }

  return { status };
}

export const notFoundHandler: RequestHandler = (
  request,
  _response,
  next,
) => {
  next(
    new AppError(
      404,
      'ROUTE_NOT_FOUND',
      `Route ${request.method} ${request.path} was not found.`,
    ),
  );
};

export const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json(toErrorResponseBody(error));
    return;
  }

  const clientHttpError = readClientHttpError(error);

  if (clientHttpError !== null) {
    const knownError =
      clientHttpError.type === undefined
        ? undefined
        : CLIENT_ERROR_DETAILS[clientHttpError.type];

    response.status(clientHttpError.status).json({
      error: {
        code: knownError?.code ?? 'INVALID_REQUEST',
        message: knownError?.message ?? 'Request could not be processed.',
      },
    });
    return;
  }

  // Log unexpected failures server-side without leaking internals to clients.
  console.error('Unhandled API error:', error);
  response.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
};
