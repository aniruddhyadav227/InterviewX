import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  envDir: '..',
  server: {
    allowedHosts: ['42eff57d-64b6-4a4b-bc8d-81c3d41cbb51--5173.eastus.adcproxy.io'],
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
