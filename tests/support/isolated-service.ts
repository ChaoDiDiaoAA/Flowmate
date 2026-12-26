import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('../../docs/Flowmate-Cloudflare-Pages-v2.2.8/', import.meta.url));
export const entrances = ['/', '/b/', '/c/', '/mobile/'];
const types: Record<string, string> = { js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', html: 'text/html' };

/** Serve only the public demo entries and assets, never the adjacent internal documents. */
export async function startStaticSite(port: number) {
  const server = createServer(async (request, response) => {
    const path = request.url?.split('?')[0] ?? '';
    const file = entrances.includes(path) ? path.slice(1) + 'index.html'
      : /^\/assets\/(?:[\w-]+\/)*[\w.-]+\.(?:js|css|svg)$/.test(path) ? path.slice(1) : undefined;
    if (!file || request.method !== 'GET') return response.writeHead(404).end();
    try {
      const bytes = await readFile(join(site, file));
      response.writeHead(200, { 'Content-Type': types[file.split('.').pop()!] + '; charset=utf-8',
        'Content-Security-Policy': "connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'" });
      response.end(bytes);
    } catch { response.writeHead(404).end(); }
  });
  const listening = once(server, 'listening');
  server.listen({ host: '127.0.0.1', port, exclusive: true });
  await listening;
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing loopback address');
  return { port: address.port, async stop() {
    if (!server.listening) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  } };
}
