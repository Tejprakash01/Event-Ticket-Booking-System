import { vi } from 'vitest';

/** A minimal fetch Response carrying a JSON body. */
export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
  });
}

export function errorResponse(status: number, code: string, message: string, details?: unknown) {
  return jsonResponse(status, { error: { code, message, ...(details ? { details } : {}) } });
}

/** A fetch mock that answers every call with the given responses in order. */
export function fetchReturning(...responses: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  responses.forEach((response) => fetch.mockResolvedValueOnce(response));
  return fetch;
}
