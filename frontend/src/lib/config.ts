/**
 * Where the API lives. Empty means same-origin: in development Vite proxies
 * /api to the backend. In production (frontend on Vercel, API on Render) set
 * VITE_API_URL at build time, e.g. https://encore-api.onrender.com.
 */
export function apiBaseUrl(): string {
  return (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
}
