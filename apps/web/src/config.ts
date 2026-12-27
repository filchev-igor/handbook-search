import { z } from 'zod';

// Empty: the API has the same address as the page (the proxy of Vite in development, Nginx in production).
const apiBaseUrlSchema = z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).default('');

/** Without a slash at the end. */
export const API_BASE_URL = apiBaseUrlSchema.parse(import.meta.env.VITE_API_BASE_URL);
