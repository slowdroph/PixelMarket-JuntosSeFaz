import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, toErrorResponseBody } from '../errors.js';

interface ClientHttpError {
  readonly status: number;
  readonly type?: string;
}

const CLIENT_ERROR_DETAILS: Record<string, { code: string; message: string }> = {
  'entity.parse.failed': {
    code: 'INVALID_JSON',
    message: 'O corpo da requisição contém JSON inválido.',
  },
  'entity.too.large': {
    code: 'PAYLOAD_TOO_LARGE',
    message: 'O corpo da requisição é muito grande.',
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
      `A rota ${request.method} ${request.path} não foi encontrada.`,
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
        message:
          knownError?.message ?? 'Não foi possível processar a requisição.',
      },
    });
    return;
  }

  // Registra falhas inesperadas no servidor sem expor detalhes internos aos clientes.
  console.error('Erro não tratado na API:', error);
  response.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ocorreu um erro inesperado.',
    },
  });
};
