import { errorResponse, fetchReturning, jsonResponse } from '../test/http';
import { ApiError, createApiClient } from './api';

function client(fetch: typeof globalThis.fetch, token: string | null = null) {
  const onSessionExpired = vi.fn();
  const api = createApiClient({ getToken: () => token, onSessionExpired, fetch });
  return { api, onSessionExpired };
}

describe('api client', () => {
  it('sends JSON bodies and returns the parsed JSON response', async () => {
    const fetch = fetchReturning(jsonResponse(201, { booking: { id: 'b1' } }));
    const { api } = client(fetch);

    const result = await api.post('/api/events/e1/book', { tickets: 2 });

    expect(result).toEqual({ booking: { id: 'b1' } });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/events/e1/book');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"tickets":2}');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
  });

  it('attaches the bearer token when signed in', async () => {
    const fetch = fetchReturning(jsonResponse(200, { events: [] }));
    const { api } = client(fetch, 'abc.def.ghi');

    await api.get('/api/events');

    expect(new Headers(fetch.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer abc.def.ghi',
    );
  });

  it('sends no Authorization header when signed out', async () => {
    const fetch = fetchReturning(jsonResponse(200, {}));
    const { api } = client(fetch, null);

    await api.get('/api/health');

    expect(new Headers(fetch.mock.calls[0][1]?.headers).has('Authorization')).toBe(false);
  });

  it('returns undefined for 204 No Content', async () => {
    const { api } = client(fetchReturning(jsonResponse(204)));

    await expect(api.del('/api/events/e1')).resolves.toBeUndefined();
  });

  it('turns the API error format into an ApiError with field messages', async () => {
    const fetch = fetchReturning(
      errorResponse(400, 'VALIDATION_ERROR', 'Request validation failed', [
        { field: 'tickets', message: 'Tickets must be a whole number' },
      ]),
    );
    const { api } = client(fetch);

    const error = await api
      .post<never>('/api/events/e1/book', { tickets: 1.5 })
      .catch((e: ApiError) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(error.fieldErrors).toEqual({ tickets: 'Tickets must be a whole number' });
  });

  it('uses the server message for business-rule errors', async () => {
    const { api } = client(
      fetchReturning(
        errorResponse(409, 'NOT_ENOUGH_SEATS', 'Only 2 seats are left for this event'),
      ),
    );

    await expect(api.post('/api/events/e1/book', { tickets: 5 })).rejects.toMatchObject({
      status: 409,
      code: 'NOT_ENOUGH_SEATS',
      message: 'Only 2 seats are left for this event',
    });
  });

  it('reports an unreachable server as a network error', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    const { api } = client(fetch);

    await expect(api.get('/api/events')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
      message: expect.stringMatching(/can't reach the server/i),
    });
  });

  it('copes with an error response that is not JSON', async () => {
    const fetch = fetchReturning(new Response('<html>Bad gateway</html>', { status: 502 }));
    const { api } = client(fetch);

    await expect(api.get('/api/events')).rejects.toMatchObject({
      status: 502,
      code: 'HTTP_502',
      message: expect.stringMatching(/something went wrong/i),
    });
  });

  it.each(['TOKEN_EXPIRED', 'INVALID_TOKEN'])(
    'signals an ended session when the token is rejected (%s)',
    async (code) => {
      const { api, onSessionExpired } = client(
        fetchReturning(errorResponse(401, code, 'Session ended')),
        'old-token',
      );

      await expect(api.get('/api/bookings/me')).rejects.toBeInstanceOf(ApiError);
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
    },
  );

  it('does not treat wrong login details as an ended session', async () => {
    const { api, onSessionExpired } = client(
      fetchReturning(errorResponse(401, 'INVALID_CREDENTIALS', 'Invalid email or password')),
    );

    await expect(api.post('/api/auth/login', {})).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it('prefixes paths with the API base URL when one is configured', async () => {
    const fetch = fetchReturning(jsonResponse(200, { events: [] }));
    const api = createApiClient({
      getToken: () => null,
      fetch,
      baseUrl: 'https://encore-api.onrender.com/',
    });

    await api.get('/api/events');

    expect(fetch.mock.calls[0][0]).toBe('https://encore-api.onrender.com/api/events');
  });
});
