import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the browser only talks to Vite. Vite passes /api requests on
    // to the Express server, so the app and the API share one origin.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
