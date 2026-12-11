import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the Vite proxy forwards /api to the Express server
// (in production nginx does the same job). SPA fallback for refresh on
// /courses/:id is built into the Vite dev server.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
