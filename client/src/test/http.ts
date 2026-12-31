import { vi } from 'vitest';
import type { ApiErrorDetail } from '../types/api';

export interface RecordedRequest {
  url: string;
  method: string;
  body: unknown;
}

type MockApiHandler = (request: RecordedRequest) => Response | Promise<Response>;

export class MockApi {
  readonly requests: RecordedRequest[] = [];
  private readonly handler: MockApiHandler;

  constructor(handler: MockApiHandler) {
    this.handler = handler;

    const fetchMock = vi.fn(
      (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url;
        const method = init?.method ?? 'GET';
        let body: unknown;

        if (typeof init?.body === 'string') {
          try {
            body = JSON.parse(init.body) as unknown;
          } catch {
            body = init.body;
          }
        }

        const recorded: RecordedRequest = { url, method, body };
        this.requests.push(recorded);

        return Promise.resolve().then(() => this.handler(recorded));
      },
    );

    vi.stubGlobal('fetch', fetchMock);
  }
}

export function apiSuccess<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify({ data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function apiFailure(
  status: number,
  code: string,
  message: string,
  details?: ApiErrorDetail[],
): Response {
  return new Response(
    JSON.stringify({
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    }),
    {
      status,
      headers: { 'Content-Type': 'application/json' },
    },
  );
}

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

export function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {
    throw new Error('Deferred promise was not initialized.');
  };
  let reject: (reason?: unknown) => void = () => {
    throw new Error('Deferred promise was not initialized.');
  };
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}
