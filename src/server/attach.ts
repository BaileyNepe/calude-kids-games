import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { LIVE_PATH, MAX_MESSAGE } from '../live/protocol';
import { Rooms } from '../live/rooms';

const MOST_PLAYERS = 400;
const BEAT = 25_000;
const APP_ORIGINS = ['capacitor://localhost', 'https://localhost'];

interface Host {
  on(event: 'upgrade', listener: (request: IncomingMessage, socket: Duplex, head: Buffer) => void): unknown;
  on(event: 'close', listener: () => void): unknown;
}

function welcome({ headers: { origin, host } }: IncomingMessage): boolean {
  if (!origin || !host) return false;
  return APP_ORIGINS.includes(origin) || (URL.canParse(origin) && new URL(origin).host === host);
}

export function attachLive(server: Host): () => void {
  const rooms = new Rooms();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE, perMessageDeflate: false });
  const quiet = new WeakSet<WebSocket>();

  sockets.on('connection', (socket) => {
    const guest = rooms.join({ send: (text) => socket.readyState === socket.OPEN && socket.send(text), close: () => socket.close(1008) });
    socket.on('message', (data, binary) => (binary ? socket.close(1003) : guest.hear(data.toString())));
    socket.on('pong', () => quiet.delete(socket));
    socket.on('close', () => guest.leave());
    socket.on('error', () => socket.terminate());
  });

  server.on('upgrade', (request, socket, head) => {
    if (request.url?.split('?')[0] !== LIVE_PATH) return;
    if (!welcome(request) || sockets.clients.size >= MOST_PLAYERS) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, (ready) => sockets.emit('connection', ready, request));
  });

  const ticking = setInterval(() => rooms.tick(), 100);
  const beating = setInterval(() => {
    for (const socket of sockets.clients) {
      if (quiet.has(socket)) socket.terminate();
      else {
        quiet.add(socket);
        socket.ping();
      }
    }
  }, BEAT);
  const stop = (): void => {
    clearInterval(ticking);
    clearInterval(beating);
    for (const socket of sockets.clients) socket.terminate();
  };
  server.on('close', stop);
  return stop;
}
