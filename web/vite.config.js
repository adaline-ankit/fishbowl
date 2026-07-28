import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const SERVER = process.env.FISHBOWL_SERVER || 'http://localhost:5757';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/events': { target: SERVER, changeOrigin: true },
      '/hook': { target: SERVER, changeOrigin: true },
      '/health': { target: SERVER, changeOrigin: true },
    },
  },
});
