// Fishbowl server: serves the built web UI + SSE event bus + Claude Code http-hook receiver
// + fake simulator. Zero external deps (Node built-ins only). See SPEC.md §5.3.
//
// In dev, Vite serves the UI on :5173 and proxies to this server on :5757.
// In production (plugin), run `npm run build` once and this server serves the whole app
// at http://localhost:5757 — no Vite needed.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromClaudeHook } from './normalize.mjs';
import { startSim } from './sim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'web', 'dist');
const RING_MAX = 3000;

const CONTENT_TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.map': 'application/json',
};

export function startFishbowlServer({ log = console.log } = {}) {
  const PORT = Number(process.env.FISHBOWL_PORT || 5757);
  const SIM_ON = process.env.FISHBOWL_SIM !== '0';
  const HOOKS_ON = process.env.FISHBOWL_HOOKS !== '0';

  /** @type {Set<http.ServerResponse>} */
  const clients = new Set();
  const ring = [];
  let lastRealEventTs = 0; // when a real Claude Code hook last fired (sim yields to this)

  function broadcast(evt) {
    ring.push(evt);
    if (ring.length > RING_MAX) ring.shift();
    const line = `data: ${JSON.stringify(evt)}\n\n`;
    for (const res of clients) { try { res.write(line); } catch {} }
  }

  function cors(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  function readJson(req) {
    return new Promise((resolve) => {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 5e6) req.destroy(); });
      req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch { resolve({}); } });
      req.on('error', () => resolve({}));
    });
  }

  function serveStatic(res, urlPath) {
    let rel = urlPath === '/' ? '/index.html' : urlPath;
    let file = path.join(DIST, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      const index = path.join(DIST, 'index.html');
      if (fs.existsSync(index)) file = index; // SPA fallback
      else {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        return res.end('<body style="background:#0a0b12;color:#dfe7ff;font-family:monospace;padding:40px">🐠 Fishbowl API is running. Build the UI with <code>npm run build</code>, or use <code>npm run dev</code>.</body>');
      }
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': CONTENT_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    cors(res);
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

    if (url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, clients: clients.size, buffered: ring.length, sim: SIM_ON }));
    }

    if (url.pathname === '/events' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
      });
      res.write('retry: 2000\n\n');
      const since = Number(url.searchParams.get('since') || 0);
      const backlog = since ? ring.filter((e) => e.ts >= since) : ring.slice(-120);
      for (const e of backlog) res.write(`data: ${JSON.stringify(e)}\n\n`);
      clients.add(res);
      const ka = setInterval(() => { try { res.write(': ka\n\n'); } catch {} }, 15000);
      req.on('close', () => { clearInterval(ka); clients.delete(res); });
      return;
    }

    if (url.pathname === '/events/recent' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(ring.slice(-500)));
    }

    if (url.pathname === '/hook' && req.method === 'POST') {
      const payload = await readJson(req);
      if (HOOKS_ON) { lastRealEventTs = Date.now(); try { broadcast(fromClaudeHook(payload)); } catch (e) { log('normalize error', e); } }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ continue: true }));
    }

    // everything else → static web app (built UI)
    if (req.method === 'GET') return serveStatic(res, url.pathname);
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });

  return new Promise((resolve) => {
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') { log(`⚠ port ${PORT} already in use — assuming Fishbowl is already running`); resolve({ server: null, broadcast, alreadyRunning: true }); }
      else { log('server error', err); resolve({ server: null, broadcast, error: err }); }
    });
    server.listen(PORT, () => {
      log(`🐠 Fishbowl on http://localhost:${PORT}  (sim ${SIM_ON ? 'ON' : 'off'})`);
      if (SIM_ON) startSim(broadcast, () => Date.now() - lastRealEventTs < 20000);
      resolve({ server, broadcast });
    });
  });
}

// CLI entry
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  startFishbowlServer();
}
