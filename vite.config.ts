/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Static single-page app: `vite build` writes dist/, which any static host can serve.
// Hosts must rewrite unknown paths to /index.html so /app/* deep links survive a refresh (see vercel.json).
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022', sourcemap: true },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx,js}'],
    environment: 'node',
  },
});
