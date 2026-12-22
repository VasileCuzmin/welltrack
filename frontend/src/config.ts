/** Base URL of the backend API, without a trailing slash. */
export const API_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '');
