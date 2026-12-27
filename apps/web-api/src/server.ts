import { resolve } from 'node:path';
import { createWebApi, type WebApiOptions } from './entry.ts';
import { failure } from './dispatch.ts';

type LocalWebOptions = Omit<WebApiOptions, 'origin'> & {
  port?: number;
  /** The Vite origin when serving behind the development proxy. */
  frontendOrigin?: string;
  dist?: string;
};

/** Serve the built application and the host's trusted adapters on loopback only. */
export function startWebServer({ port = 0, frontendOrigin, dist = resolve(import.meta.dir, '../../web/dist'),
  ...services }: LocalWebOptions) {
  if (frontendOrigin !== undefined) {
    const url = new URL(frontendOrigin);
    if (url.origin !== frontendOrigin || url.protocol !== 'http:' || url.hostname !== '127.0.0.1') {
      throw Error('Expected the local Vite origin');
    }
  }
  let api: ReturnType<typeof createWebApi>;
  const server = Bun.serve({
    hostname: '127.0.0.1', port,
    async fetch(request, listener) {
      const url = new URL(request.url);
      if (url.origin !== (frontendOrigin ?? listener.url.origin)) return failure(403, 'forbidden');
      if (/^\/api(?:\/|$)/.test(url.pathname)) return api(request);
      if (frontendOrigin || !['GET', 'HEAD'].includes(request.method)) return failure(404, 'not_found');
      const page = /^\/(?:(?:b|c|mobile)(?:\/[\w-]+)?\/?)?$/.test(url.pathname);
      if (!page && !/^\/assets\/[\w.-]+\.(?:css|js|svg|png|webp|woff2?)$/.test(url.pathname)) {
        return failure(404, 'not_found');
      }
      const file = Bun.file(resolve(dist, page ? 'index.html' : url.pathname.slice(1)));
      if (!await file.exists()) return failure(page ? 503 : 404, page ? 'unavailable' : 'not_found');
      return new Response(file, { headers: { 'Cache-Control': 'no-cache' } });
    },
  });
  api = createWebApi({ ...services, origin: frontendOrigin ?? server.url.origin });
  return server;
}

// The standalone listener has no business identity. Hosts inject their own
// adapters through startWebServer. Never grant a role from the URL or process.
if (import.meta.main) {
  const server = startWebServer({ audit: () => {}, frontendOrigin: process.env.FLOWMATE_WEB_ORIGIN });
  console.log('Flowmate Web', server.url.origin);
}
