// Fishbowl server: SSE event bus + Claude Code http-hook receiver + fake simulator.
// Zero external deps (Node built-ins only). See SPEC.md §5.3.

import http from 'node:http';
import { fromClaudeHook } from './normalize.mjs';
import { startSim } from './sim.mjs';

const PORT = Number(process.env.FISHBOWL_PORT || 5757);
const SIM_ON = process.env.FISHBOWL_SIM !== '0';
const HOOKS_ON = process.env.FISHBOWL_HOOKS !== '0'; // set 0 to ignore live hooks (clean sim recording)
const RING_MAX = 3000;

/** @type {Set<http.ServerResponse>} */
const clients = new Set();
/** @type {any[]} in-memory replay buffer */
const ring = [];

function broadcast(evt) {
  ring.push(evt);
  if (ring.length > RING_MAX) ring.shift();
  const line = `data: ${JSON.stringify(evt)}\n\n`;
  for (const res of clients) {
    try { res.write(line); } catch { /* client gone; cleaned on close */ }
  }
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

const server = http.createServer(async (req, res) => {
  cors(res);
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, clients: clients.size, buffered: ring.length, sim: SIM_ON }));
  }

  // Live event stream (SSE)
  if (url.pathname === '/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    // replay recent so a fresh tab isn't empty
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

  // Claude Code http-hook receiver. Observer only: always allow Claude to continue.
  if (url.pathname === '/hook' && req.method === 'POST') {
    const payload = await readJson(req);
    if (HOOKS_ON) {
      try { broadcast(fromClaudeHook(payload)); } catch (e) { console.error('normalize error', e); }
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ continue: true }));
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not found' }));
});

server.listen(PORT, () => {
  console.log(`🐠 Fishbowl server on http://localhost:${PORT}  (sim ${SIM_ON ? 'ON' : 'off'})`);
  if (SIM_ON) startSim(broadcast);
});
