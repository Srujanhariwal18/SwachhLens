import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, 'VITE_');
  const apiUrl = env.VITE_API_URL && /^https?:\/\//i.test(env.VITE_API_URL)
    ? new URL(env.VITE_API_URL)
    : undefined;
  const backendUrl = process.env.VITE_BACKEND_URL || env.VITE_BACKEND_URL || apiUrl?.origin || 'http://127.0.0.1:5000';
  const apiPath = apiUrl?.pathname.replace(/\/+$/, '') || '/api/v1';
  return {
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
        target: backendUrl,
        rewrite: path => path.replace(/^\/api\/v1(?=\/|$)/, apiPath),
        changeOrigin: true,
        secure: false,
        timeout: 60000,
        proxyTimeout: 60000,
        configure: (proxy) => {
          proxy.on('error', (err: any, req, res: any) => {
            const isRefused = err?.code === 'ECONNREFUSED';
            if (isRefused) {
              console.warn(
                `[CleanCity] Backend API is unreachable at ${backendUrl}. Start it with npm --prefix backend run dev.`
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
                    ? 'Backend API is unreachable. Start the backend and check VITE_BACKEND_URL.'
                    : 'Backend service temporarily unavailable. Please retry.',
                })
              );
            }
          });
        },
      },
    },
  },
  };
});

