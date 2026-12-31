import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/SkyCall/' : '/',
  plugins: [react()],
  server: {
    allowedHosts: ['beebe8c9-c54f-464c-801f-45de7c8ee544--5173.westus.adcproxy.io'],
  },
});
