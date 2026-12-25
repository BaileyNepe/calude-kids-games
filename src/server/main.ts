import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import sirv from 'sirv';
import { LIVE_PATH } from '../live/protocol';
import { attachLive } from './attach';

const port = Number(process.env.PORT ?? 8080);
const folder = process.env.SITE ?? fileURLToPath(new URL('../dist', import.meta.url));

const files = sirv(folder, {
  gzip: true,
  single: true,
  setHeaders: (response, path) => {
    response.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate');
    response.setHeader('X-Content-Type-Options', 'nosniff');
  },
});

const server = createServer((request, response) => {
  if (request.url === '/healthz') {
    response.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok\n');
    return;
  }
  files(request, response, () => {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found\n');
  });
});

const stopLive = attachLive(server);
server.on('upgrade', (request, socket) => {
  if (request.url?.split('?')[0] !== LIVE_PATH) socket.destroy();
});
server.listen(port, () => console.log(`Math World is on port ${port}`));

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    stopLive();
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
