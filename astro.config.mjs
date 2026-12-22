import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

/** Simulator memakai SharedArrayBuffer (Atomics.wait), yang butuh isolasi cross-origin. Sama dengan public/_headers. */
const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  output: 'static',
  integrations: [react()],
  server: { headers: ISOLATION_HEADERS },
  // Worker simulasi memuat mesin per board secara dinamis, jadi butuh format ES.
  vite: { worker: { format: 'es' } },
});
