// Fishbowl MCP server (stdio). Registered by the Claude Code plugin so it auto-starts:
// it boots the Fishbowl HTTP/SSE server (which receives this session's hooks and serves the UI)
// and exposes tools to open/inspect the viewer. Protocol I/O is on stdout; all logs go to stderr.

import { startFishbowlServer } from './server.mjs';

const PORT = Number(process.env.FISHBOWL_PORT || 5757);
const URL = `http://localhost:${PORT}`;
const log = (...a) => console.error('[fishbowl-mcp]', ...a);

// boot the HTTP server (serves UI + receives hooks). Logs to stderr.
await startFishbowlServer({ log });

const TOOLS = [
  {
    name: 'open_fishbowl',
    description: 'Open the Fishbowl live agent-visualizer in the browser. Returns the local URL to open in a browser tab/pane so the user can watch this session as a living graph.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'fishbowl_status',
    description: 'Report whether the Fishbowl server is running and how many events/clients it has.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

function send(msg) { process.stdout.write(JSON.stringify(msg) + '\n'); }
function reply(id, result) { send({ jsonrpc: '2.0', id, result }); }
function fail(id, code, message) { send({ jsonrpc: '2.0', id, error: { code, message } }); }

async function handle(msg) {
  const { id, method, params } = msg;
  const isRequest = id !== undefined && id !== null;

  switch (method) {
    case 'initialize':
      return reply(id, {
        protocolVersion: params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'fishbowl', version: '0.1.0' },
      });
    case 'notifications/initialized':
    case 'initialized':
      return; // notification, no response
    case 'ping':
      return reply(id, {});
    case 'tools/list':
      return reply(id, { tools: TOOLS });
    case 'tools/call': {
      const name = params?.name;
      if (name === 'open_fishbowl') {
        return reply(id, { content: [{ type: 'text', text: `Fishbowl is live at ${URL} — open it in a browser to watch this session. Every Claude Code event is already streaming in.` }] });
      }
      if (name === 'fishbowl_status') {
        let health = '{}';
        try { health = await (await fetch(`${URL}/health`)).text(); } catch {}
        return reply(id, { content: [{ type: 'text', text: `Fishbowl server ${URL} — ${health}` }] });
      }
      return fail(id, -32602, `unknown tool: ${name}`);
    }
    default:
      if (isRequest) return fail(id, -32601, `method not found: ${method}`);
  }
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { log('bad json', line.slice(0, 80)); continue; }
    Promise.resolve(handle(msg)).catch((e) => log('handler error', e));
  }
});
process.stdin.on('end', () => process.exit(0));
log(`ready — serving ${URL}`);
