import type { ApiErrorDetail, ApiSuccessResponse } from '../types/api';

const FALLBACK_API_URL = 'http://localhost:5000';

function resolveApiBaseUrl(): string {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim();

  return (configuredUrl ? configuredUrl : FALLBACK_API_URL).replace(/\/+$/, '');
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code: string,
    details: ApiErrorDetail[] = [],
    cause?: unknown,
  ) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseErrorDetails(value: unknown): ApiErrorDetail[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item): ApiErrorDetail[] => {
    if (
      isRecord(item) &&
      typeof item.path === 'string' &&
      typeof item.message === 'string'
    ) {
      return [{ path: item.path, message: item.message }];
    }

    return [];
  });
}

function parseApiError(payload: unknown, status: number): ApiError {
  if (isRecord(payload) && isRecord(payload.error)) {
    const errorBody = payload.error;
    const message =
      typeof errorBody.message === 'string' && errorBody.message.length > 0
        ? errorBody.message
        : 'Não foi possível concluir a requisição.';
    const code =
      typeof errorBody.code === 'string' && errorBody.code.length > 0
        ? errorBody.code
        : 'HTTP_ERROR';
    const details = parseErrorDetails(errorBody.details);

    return new ApiError(message, status, code, details);
  }

  return new ApiError(
    `A requisição falhou com o status ${status}.`,
    status,
    'HTTP_ERROR',
  );
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
}

/**
 * Wrapper central de fetch para a API pública do PixelMarket.
 * Sempre resolve o payload `{ data }` desembrulhado ou lança um ApiError.
 */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  const init: RequestInit = { method, headers };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.body);
  }

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch (error: unknown) {
    throw new ApiError(
      'Não foi possível acessar o PixelMarket. Verifique sua conexão e tente novamente.',
      0,
      'NETWORK_ERROR',
      [],
      error,
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch (error: unknown) {
    if (!response.ok) {
      throw new ApiError(
        `A requisição falhou com o status ${response.status}.`,
        response.status,
        'HTTP_ERROR',
        [],
        error,
      );
    }

    throw new ApiError(
      'O servidor retornou uma resposta inesperada. Tente novamente.',
      response.status,
      'INVALID_RESPONSE',
      [],
      error,
    );
  }

  if (!response.ok) {
    throw parseApiError(payload, response.status);
  }

  if (!isRecord(payload) || !('data' in payload)) {
    throw new ApiError(
      'O servidor retornou uma resposta inesperada. Tente novamente.',
      response.status,
      'INVALID_RESPONSE',
    );
  }

  return (payload as unknown as ApiSuccessResponse<T>).data;
}
