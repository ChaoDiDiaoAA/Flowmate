import { defineConfig, type ProxyOptions } from 'vite';
import type { ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';

function unavailable(response: ServerResponse) {
  if (response.headersSent || response.writableEnded) return;
  response.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify({ code: 'unavailable', traceId: crypto.randomUUID(), requestId: null, retryable: true }));
}

// Keep the browser Host and Origin intact for the API's same-origin checks.
function apiProxy(port: string | undefined): ProxyOptions {
  if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
    throw Error('FLOWMATE_WEB_API_PORT must be a loopback port');
  }
  return {
    target: port ? 'http://127.0.0.1:' + port : undefined,
    changeOrigin: false,
    bypass(request, response) {
      if (!response) return false;
      if (port && Number(port) !== request.socket.localPort) return;
      unavailable(response);
      return request.url;
    },
    configure(proxy) {
      proxy.on('proxyRes', (upstream, request, response) => {
        if (request.url?.split('?')[0] !== '/api/v1/me') return;
        if (!/^application\/json(?:;|$)/i.test(upstream.headers['content-type'] ?? '')) {
          upstream.resume();
          unavailable(response);
        }
      });
      proxy.on('error', (_error, _request, response) => {
        if ('writeHead' in response) unavailable(response);
      });
    },
  };
}

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom'] },
  server: { host: '127.0.0.1', cors: false, proxy: { '^/api(?:/|[?]|$)': apiProxy(process.env.FLOWMATE_WEB_API_PORT) } },
  preview: { host: '127.0.0.1', cors: false },
});
