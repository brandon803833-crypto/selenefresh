import express from 'express';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { server as wisp } from '@mercuryworkshop/wisp-js/server';
import { scramjetPath } from '@mercuryworkshop/scramjet/path';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT || 3000);

function packageDir(name) {
  // The package entry directory contains its browser-ready bundles.
  return path.dirname(require.resolve(name));
}

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  next();
});
app.get('/health', (_req, res) => res.json({ ok: true, service: 'selene-fresh-browser' }));

// Scramjet runtime, controller, helper utilities, and Libcurl transport.
app.use('/scram', express.static(scramjetPath));
app.use('/controller', express.static(packageDir('@mercuryworkshop/scramjet-controller')));
app.use('/utils', express.static(packageDir('@mercuryworkshop/scramjet-utils')));
app.use('/libcurl', express.static(packageDir('@mercuryworkshop/libcurl-transport')));
app.use('/epoxy', express.static(packageDir('@mercuryworkshop/epoxy-transport')));

app.use(express.static(path.join(here, 'public')));
app.get('*', (_req, res) => res.sendFile(path.join(here, 'public', 'index.html')));

// Wisp is the WebSocket tunnel used by the browser-side Libcurl transport.
httpServer.on('upgrade', (req, socket, head) => {
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  if (pathname === '/wisp/') {
    req.url = '/wisp/';
    wisp.routeRequest(req, socket, head);
  } else {
    socket.end();
  }
});

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`Selene Fresh listening on ${port}`);
});
