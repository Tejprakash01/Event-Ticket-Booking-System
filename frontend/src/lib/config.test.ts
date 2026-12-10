import { apiBaseUrl } from './config';

describe('apiBaseUrl', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is empty by default, so requests stay same-origin (Vite proxy in development)', () => {
    vi.stubEnv('VITE_API_URL', '');
    expect(apiBaseUrl()).toBe('');
  });

  it('uses VITE_API_URL without a trailing slash', () => {
    vi.stubEnv('VITE_API_URL', 'https://encore-api.onrender.com/');
    expect(apiBaseUrl()).toBe('https://encore-api.onrender.com');
  });
});
