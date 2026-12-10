/** One invalid field, as listed in a VALIDATION_ERROR's details. */
export interface FieldError {
  field: string;
  message: string;
}

/** Any failed API call. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** Field name → message, for showing validation errors next to inputs. */
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = Object.fromEntries(details.map(({ field, message }) => [field, message]));
  }
}

export interface ApiClientOptions {
  getToken: () => string | null;
  /** Called when the server rejects the stored token (expired or invalid). */
  onSessionExpired?: () => void;
  fetch?: typeof globalThis.fetch;
  /** API origin to prefix paths with, e.g. https://api.example.com; '' for same-origin. */
  baseUrl?: string;
}

export type ApiClient = ReturnType<typeof createApiClient>;

// The only 401s that mean "your stored session is no longer valid".
const SESSION_ENDED_CODES = new Set(['TOKEN_EXPIRED', 'INVALID_TOKEN']);

export function createApiClient({
  getToken,
  onSessionExpired,
  fetch,
  baseUrl = '',
}: ApiClientOptions) {
  const origin = baseUrl.replace(/\/+$/, '');
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    if (body !== undefined) headers.set('Content-Type', 'application/json');
    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    let response: Response;
    try {
      // Resolved per call so tests (and the browser) can swap fetch at any time.
      response = await (fetch ?? globalThis.fetch)(`${origin}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        "Can't reach the server. Check your connection and try again.",
      );
    }

    if (response.status === 204) return undefined as T;
    const payload = await readJson(response);

    if (!response.ok) {
      const error = toApiError(response.status, payload);
      if (response.status === 401 && SESSION_ENDED_CODES.has(error.code)) onSessionExpired?.();
      throw error;
    }
    return payload as T;
  }

  return {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, body),
    put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
    del: <T = void>(path: string) => request<T>('DELETE', path),
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function toApiError(status: number, payload: unknown): ApiError {
  const error = (payload as { error?: { code?: string; message?: string; details?: unknown } })
    ?.error;
  if (!error?.code || !error.message) {
    return new ApiError(status, `HTTP_${status}`, 'Something went wrong. Please try again.');
  }
  const details = Array.isArray(error.details) ? (error.details as FieldError[]) : [];
  return new ApiError(status, error.code, error.message, details);
}

/** A user-facing message for anything thrown by an API call. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}
