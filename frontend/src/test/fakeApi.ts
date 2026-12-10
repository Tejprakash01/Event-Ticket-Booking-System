import { vi } from 'vitest';
import { errorResponse, jsonResponse } from './http';

type Handler = (request: { body: unknown; url: URL; headers: Headers }) => Response;
export type Routes = Record<string, Handler | Response>;

/**
 * Replaces global fetch with a tiny fake backend. Keys are "METHOD /path"
 * (path without query string). Unmatched calls fail loudly with a 404 so a
 * test never silently depends on a request it did not set up.
 */
export function fakeApi(routes: Routes) {
  const calls: { method: string; path: string; url: URL; body: unknown; headers: Headers }[] = [];

  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, path: url.pathname, url, body, headers });

    const route = routes[`${method} ${url.pathname}`];
    if (!route)
      return errorResponse(404, 'ROUTE_NOT_FOUND', `No fake for ${method} ${url.pathname}`);
    return typeof route === 'function' ? route({ body, url, headers }) : route.clone();
  });
  vi.stubGlobal('fetch', fetch);

  return {
    calls,
    callsTo: (method: string, path: string) =>
      calls.filter((call) => call.method === method && call.path === path),
  };
}

export { errorResponse, jsonResponse };
