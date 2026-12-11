import express from 'express';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { server as wisp } from '@mercuryworkshop/wisp-js/server';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT || 3000);

function packageDir(name) {
  // Resolve the package's public entry point, then walk upward to its
  // physical package root. This avoids importing the unexported
  // './package.json' subpath (which Scramjet intentionally blocks).
  let current = path.dirname(require.resolve(name));
  while (true) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current;
    const parent = path.dirname(current);
    if (parent === current) throw new Error(`Could not locate package root for ${name}`);
    current = parent;
  }
}
function staticPackage(route, name, subdir = '.') {
  const root = path.resolve(packageDir(name), subdir);
  app.use(route, express.static(root, { fallthrough: true, setHeaders(res) {
    if (res.req.path.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm');
  }}));
}

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  next();
});
app.get('/health', (_req, res) => res.json({ ok: true, service: 'selene-fresh-browser' }));

// Scramjet browser runtime files.
staticPackage('/scram', '@mercuryworkshop/scramjet');
staticPackage('/scram-controller', '@mercuryworkshop/scramjet-controller');
staticPackage('/scram-utils', '@mercuryworkshop/scramjet-utils');
staticPackage('/scram-epoxy', '@mercuryworkshop/epoxy-transport');
staticPackage('/scram-libcurl', '@mercuryworkshop/libcurl-transport');

app.get('/scram-sw.js', (_req, res) => {
  res.type('application/javascript').sendFile(path.join(here, 'scram-sw.js'));
});
app.use(express.static(path.join(here, 'public')));
app.get('*', (_req, res) => res.sendFile(path.join(here, 'public', 'index.html')));

// Wisp WebSocket relay on the same origin.
httpServer.on('upgrade', (req, socket, head) => {
  if (req.url?.startsWith('/wisp/')) {
    try { wisp(req, socket, head); }
    catch { socket.destroy(); }
  } else {
    socket.destroy();
  }
});

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`Selene Fresh listening on ${port}`);
});
