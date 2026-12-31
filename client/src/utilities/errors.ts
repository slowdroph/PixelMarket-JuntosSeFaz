import { ApiError } from '../services/apiClient';
import type { ApiErrorDetail } from '../types/api';

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  return fallback;
}

/**
 * Product and order detail endpoints return 400 for malformed IDs and 404 for
 * records that are missing or unavailable to the public.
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
