import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Another address only for the end-to-end tests (playwright.config.ts).
const API_URL = process.env.PROXY_API_URL ?? 'http://127.0.0.1:3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  // The one .env of the repository; only names that start with VITE_ can reach the browser.
  envDir: '../..',
  server: {
    // No `host` here and no --host: the dev server listens on this machine only (CVE-2026-140097 needs an exposed one).
    strictPort: true,
    // The browser sees one address, as behind Nginx in production, so the API needs no CORS.
    proxy: { '/api': API_URL }
  }
});
