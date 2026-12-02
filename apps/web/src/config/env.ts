/**
 * Resolves the backend API base URL safely across local dev and production builds.
 * If `VITE_API_URL` is omitted during a same-origin production build behind Nginx,
 * falls back to `${window.location.origin}/api/v1` instead of `localhost:3000`.
 */
const rawConfiguredApiUrl = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');

export const API_BASE_URL =
  rawConfiguredApiUrl ||
  (import.meta.env.PROD && typeof window !== 'undefined'
    ? `${window.location.origin}/api/v1`
    : 'http://localhost:3000/api/v1');
