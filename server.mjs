import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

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

createServer(async (req, res) => {
  const path = (req.url || '/').split('?')[0];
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
}).listen(port, host, () => console.log('GymLog: http://' + host + ':' + port));
