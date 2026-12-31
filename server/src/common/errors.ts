export interface ErrorDetail {
  path: string;
  message: string;
}

export interface AppErrorOptions {
  cause?: unknown;
  details?: readonly ErrorDetail[];
}

export interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: readonly ErrorDetail[];
  };
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: readonly ErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    options: AppErrorOptions = {},
  ) {
    super(
      message,
      options.cause === undefined ? undefined : { cause: options.cause },
    );
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;

    if (options.details !== undefined) {
      this.details = options.details;
    }
  }
}

export function toErrorResponseBody(error: AppError): ErrorResponseBody {
  return {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    },
  };
}
