export class ApiError extends Error {
  status = 0;
  code = '';
  fieldErrors: Record<string, string> = {};
}

export interface ApiClientOptions {
  getToken: () => string | null;
  onSessionExpired?: () => void;
  fetch?: typeof globalThis.fetch;
}

export function createApiClient(_options: ApiClientOptions) {
  const notReady = async (..._args: unknown[]): Promise<unknown> => {
    throw new Error('not implemented');
  };
  return { get: notReady, post: notReady, put: notReady, del: notReady };
}
