import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const serverPort = Number(process.env.PORT ?? 3000);

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // listen on the LAN so phones can reach the dev server
    port: 5173,
    proxy: {
      '/ws': { target: `ws://localhost:${serverPort}`, ws: true },
      '/api': { target: `http://localhost:${serverPort}` },
      '/media': { target: `http://localhost:${serverPort}` },
      '/portraits': { target: `http://localhost:${serverPort}` },
    },
  },
});
