import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API is proxied in development so the refresh cookie is same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: process.env.API_URL || 'http://localhost:4000', changeOrigin: false } },
  },
});
