import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_URL || 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false,
        timeout: 60000,
        proxyTimeout: 60000,
        configure: (proxy) => {
          proxy.on('error', (err: any, req, res: any) => {
            const isRefused = err?.code === 'ECONNREFUSED';
            if (isRefused) {
              console.warn(
                `\x1b[33m[CleanCity Proxy Notice]\x1b[0m Backend API is offline on port 5000. Start backend with: npm run dev (or run both with npm run dev:all)`
              );
            } else {
              console.warn(`[vite proxy warn] ${req.method} ${req.url} issue:`, err.message);
            }
            if (res && !res.headersSent && typeof res.writeHead === 'function') {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  status: 'error',
                  code: isRefused ? 'BACKEND_OFFLINE' : 'PROXY_ERROR',
                  message: isRefused
                    ? 'Backend API server is not running on port 5000. Start backend using "npm run dev" or "npm run dev:all".'
                    : 'Backend service temporarily unavailable. Please retry.',
                })
              );
            }
          });
        },
      },
    },
  },
});

