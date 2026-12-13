import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createSyncHandler } from './sync-server.mjs';

const root = new URL('./public/', import.meta.url);
const files = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/app.css': 'app.css',
  '/app.js': 'app.js',
  '/domain.js': 'domain.js',
  '/journal.js': 'journal.js',
  '/catalog.js': 'catalog.js',
  '/view.js': 'view.js',
  '/sync.js': 'sync.js',
  '/manifest.webmanifest': 'manifest.webmanifest',
  '/sw.js': 'sw.js',
  '/hero.jpg': 'hero.jpg',
  '/icon-192.png': 'icon-192.png',
  '/icon-512.png': 'icon-512.png'
};
const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', jpg: 'image/jpeg', png: 'image/png',
  webmanifest: 'application/manifest+json'
};

const port = Number(process.env.GYMLOG_PORT || 4173);
const host = process.env.GYMLOG_HOST || '127.0.0.1';
const sync = createSyncHandler({
  key:process.env.GYMLOG_SYNC_KEY,
  file:process.env.GYMLOG_SYNC_FILE || fileURLToPath(new URL('./.gymlog-sync.json',import.meta.url))
});

const certPath = process.env.GYMLOG_TLS_CERT;
const keyPath = process.env.GYMLOG_TLS_KEY;
if (Boolean(certPath) !== Boolean(keyPath)) {
  throw new Error('Dla HTTPS podaj jednocześnie GYMLOG_TLS_CERT i GYMLOG_TLS_KEY.');
}
const server = certPath ?
  httpsServer({ cert:await readFile(certPath),key:await readFile(keyPath) }) : httpServer();

server.on('request', async (req, res) => {
  const path = (req.url || '/').split('?')[0];
  if (path === '/api/sync') return sync(req,res);
  const file = Object.hasOwn(files, path) && files[path];
  if (!file || !['HEAD', 'GET'].includes(req.method)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL(file, root));
    res.writeHead(200, {
      'Content-Type': types[file.split('.').at(-1)],
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    }).end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(500).end();
  }
});

server.listen(port,host,() => {
  const address = host.includes(':') ? '[' + host + ']' : host;
  console.log('GymLog: ' + (certPath ? 'https' : 'http') + '://' + address + ':' + server.address().port);
});
