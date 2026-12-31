import { ApiError } from '../services/apiClient';
import type { ApiErrorDetail } from '../types/api';

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  return fallback;
}

/**
 * Os endpoints de detalhe de produto e de pedido retornam 400 para IDs
 * malformados e 404 para registros ausentes ou indisponíveis ao público.
 */
export function isUnavailableError(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 400 || error.status === 404)
  );
}

export function getValidationDetailsMessage(
  error: unknown,
  fallback: string,
): string {
  if (error instanceof ApiError) {
    if (error.code === 'VALIDATION_ERROR' && error.details.length > 0) {
      const messages = error.details.map(
        (detail: ApiErrorDetail) => detail.message,
      );
      return messages.join(' ');
    }

    return error.message;
  }

  return fallback;
}
