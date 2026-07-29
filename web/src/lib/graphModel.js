// Reduces the normalized event stream into a live { nodes, links } graph.
// Node objects are STABLE references (react-force-graph preserves positions across refreshes).
// apply() returns visual "effects" (bursts/shake/gate/shockwave) for the renderer to play.
//
// MULTI-SESSION & PERSISTENCE-FIRST: the graph NEVER wipes on a new session. Multiple concurrent
// Claude Code sessions (and their subagents) each get their own session subgraph and all coexist,
// so starting a second session — or spawning a subagent — never makes your world vanish.

import { shortTool, verbFor } from './palette.js';

export class GraphModel {
  constructor(opts = {}) {
    this.groomEnabled = opts.groom !== false; // replay models set groom:false to keep full history
    this.reset();
  }

  reset(session_id = null) {
    this.session_id = session_id;             // most-recently-active session (for label/stats)
    this.currentPromptBySession = new Map();  // sid -> last prompt event id (per-session prompt chain)
    this.sessions = new Set();                // every session id we've seen
    this.nodesById = new Map();
    this.linksByKey = new Map();
    this.nodes = [];
    this.links = [];
    this.stats = {
      tokens: 0, events: 0, agents: 0, files: 0, startedAt: null, session: session_id,
      tools: {}, prompt: null, source: null, byType: {}, todos: [], notifications: [], compactions: 0,
      sessions: 0,
    };
  }

  // stable, session-scoped node keys so two sessions never collide (and never overwrite each other)
  _sid(e) { return e.session_id || this.session_id || 'main'; }
  _sessionKey(sid) { return `session:${sid}`; }
  _agentKey(sid, agentId) { return `agent:${sid}:${agentId || 'main'}`; }
  _promptKey(sid, id) { return `prompt:${sid}:${id}`; }
  _fileKey(sid, path) { return `file:${sid}:${path}`; }

  _node(id, init) {
    let n = this.nodesById.get(id);
    if (!n) {
      n = { id, heat: 0, born: performance.now(), lastActive: performance.now(), pulseUntil: 0, dead: false, recent: [], ...init };
      this.nodesById.set(id, n);
      this.nodes.push(n);
    }
    return n;
  }

  _link(source, target, kind) {
    const key = `${source}->${target}`;
    let l = this.linksByKey.get(key);
    if (!l) {
      l = { source, target, kind, activeUntil: 0 };
      this.linksByKey.set(key, l);
      this.links.push(l);
    }
    return l;
  }

  _touch(n, ms = 900) {
    const t = performance.now();
    n.lastActive = t;
    n.pulseUntil = t + ms;
    n.dead = false;
  }

  _recent(n, text, meta) {
    if (!text) return;
    n.recent.unshift({ t: Date.now(), text, ...(meta || {}) });
    if (n.recent.length > 300) n.recent.pop(); // keep full command history per node
  }

  _remove(id) {
    if (!this.nodesById.has(id)) return;
    this.nodesById.delete(id);
    const i = this.nodes.findIndex((n) => n.id === id);
    if (i >= 0) this.nodes.splice(i, 1);
    for (let j = this.links.length - 1; j >= 0; j--) {
      const l = this.links[j];
      const s = typeof l.source === 'object' ? l.source.id : l.source;
      const t = typeof l.target === 'object' ? l.target.id : l.target;
      if (s === id || t === id) { this.links.splice(j, 1); this.linksByKey.delete(`${s}->${t}`); }
    }
  }

  // Persistence-first: KEEP everything every session did — files and (dimmed) stopped agents stay
  // so you can click any node and see all its operations, and the graph grows over time.
  // Only a high safety cap trims the oldest dead files if the whole world gets truly enormous.
  groom() {
    const MAX = 600;
    if (this.nodes.length > MAX) {
      const files = this.nodes
        .filter((n) => n.kind === 'file')
        .sort((a, b) => (a.lastActive || 0) - (b.lastActive || 0));
      const over = this.nodes.length - MAX;
      for (let i = 0; i < Math.min(over, files.length); i++) this._remove(files[i].id);
    }
    this.stats.files = this.nodes.filter((n) => n.kind === 'file').length;
    this.stats.agents = this.nodes.filter((n) => n.kind === 'agent' && !n.dead).length;
  }

  _ensureSession(sid, e) {
    const skey = this._sessionKey(sid);
    const created = !this.nodesById.has(skey);
    const s = this._node(skey, { kind: 'session', label: 'session', sessionId: sid });
    if (created) { this.sessions.add(sid); if (this.stats.startedAt == null) this.stats.startedAt = e?.ts || Date.now(); }
    return s;
  }

  // returns array of effects: { type, nodeId?, mag? }
  apply(e) {
    const fx = [];
    this.stats.events += 1;

    const sid = this._sid(e);
    this.session_id = sid; // track the most-recent session for stats/labels (does NOT wipe others)
    const sessionNodeId = this._sessionKey(sid);
    const agentId = e.agent_id || 'main';
    const agentKey = this._agentKey(sid, agentId);
    const curPrompt = this.currentPromptBySession.get(sid);
    const curPromptKey = curPrompt ? this._promptKey(sid, curPrompt) : null;

    // session.start no longer WIPES — it just (re)activates this session's subgraph.
    if (e.kind === 'session.start') {
      this.stats.source = e.agent;
      const s = this._ensureSession(sid, e);
      this._touch(s, 1500);
      this._afterApply(e, sid);
      return fx;
    }

    const ensureAgent = () => {
      const created = !this.nodesById.has(agentKey);
      const a = this._node(agentKey, {
        kind: 'agent',
        label: agentId === 'main' ? 'main' : `${e.agent_type || 'sub'}·${String(agentId).slice(0, 6)}`,
        agentType: e.agent_type || (agentId !== 'main' ? 'subagent' : 'main'),
        sessionId: sid,
      });
      if (e.effort) a.effort = e.effort;
      this._ensureSession(sid, e);
      const parent = e.parent_id
        ? this._agentKey(sid, e.parent_id)
        : (curPromptKey && this.nodesById.has(curPromptKey) ? curPromptKey : sessionNodeId);
      if (this.nodesById.has(parent)) this._link(parent, agentKey, 'spawn');
      if (created) fx.push({ type: 'bloom', nodeId: agentKey, mag: 0.6 });
      return a;
    };

    // Files are grouped under a per-directory node (agent → dir → file) so a real Claude Code
    // session — one main agent touching dozens of files — reads as a small tree of folders
    // instead of a hairball of edges radiating from a single accumulating node.
    const touchFile = (path, ms, opText) => {
      if (!path) return null;
      const fid = this._fileKey(sid, path);
      const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '.';
      const did = `dir:${sid}:${dir}`;
      const d = this._node(did, { kind: 'dir', label: dir === '.' ? '·' : (dir.split('/').pop() || dir), path: dir, sessionId: sid });
      this._touch(d, ms);
      const f = this._node(fid, { kind: 'file', label: path.split('/').pop(), path, cwd: e.cwd || null, sessionId: sid, dir: did });
      this._touch(f, ms);
      const verb = verbFor(e.tool_name);
      const ld = this._link(agentKey, did, 'branch'); ld.activeUntil = performance.now() + ms * 0.7; ld.verb = verb;
      const lf = this._link(did, fid, 'touch'); lf.activeUntil = performance.now() + ms * 0.6; lf.verb = verb;
      if (opText) { this._recent(f, opText, { by: agentId }); this._recent(d, `${opText}${path === dir ? '' : ' · ' + path.split('/').pop()}`, { by: agentId, file: path }); }
      return fid;
    };

    switch (e.kind) {
      case 'prompt': {
        const s = this._ensureSession(sid, e);
        this._touch(s, 1200);
        const text = e.raw?.prompt || e.raw?.user_prompt || e.message || 'prompt';
        this.stats.prompt = text;
        // name the session after its FIRST prompt — mirrors the chat title Claude Code shows in
        // its session side-sheet — so sessions are identifiable at a glance (not all "session").
        if (!s.namedByPrompt) { s.label = text.length > 26 ? text.slice(0, 25) + '…' : text; s.title = text; s.namedByPrompt = true; }
        const pid = this._promptKey(sid, e.id);
        const p = this._node(pid, { kind: 'prompt', label: text.length > 22 ? text.slice(0, 21) + '…' : text, fullPrompt: text, sessionId: sid });
        this._touch(p, 1400);
        const from = curPromptKey || sessionNodeId;
        this._link(from, pid, 'chain');
        this.currentPromptBySession.set(sid, e.id);
        break;
      }
      case 'subagent.start': {
        const a = ensureAgent();
        this._touch(a, 1400);
        this._recent(a, `spawned (${e.agent_type || 'subagent'})`, { tool: 'Task' });
        fx.push({ type: 'bloom', nodeId: agentKey, mag: 1 });
        break;
      }
      case 'subagent.stop': {
        const a = this.nodesById.get(agentKey);
        if (a) { a.dead = true; a.pulseUntil = 0; a.awaiting = false; this._recent(a, 'stopped'); }
        break;
      }
      case 'tool.pre': {
        const a = ensureAgent();
        a.lastTool = e.tool_name; a.lastToolAt = performance.now(); a.awaiting = false;
        if (e.effort) a.effort = e.effort;
        if (e.tool_name) this.stats.tools[e.tool_name] = (this.stats.tools[e.tool_name] || 0) + 1;
        this._touch(a, 900);
        const parentId = e.parent_id
          ? this._agentKey(sid, e.parent_id)
          : (curPromptKey && this.nodesById.has(curPromptKey) ? curPromptKey : sessionNodeId);
        const l = this._link(parentId, agentKey, 'spawn');
        l.activeUntil = performance.now() + 900;
        l.verb = verbFor(e.tool_name);
        fx.push({ type: 'ripple', nodeId: agentKey, mag: 0.5 });
        break;
      }
      case 'tool.post': {
        const a = ensureAgent();
        a.lastTool = e.tool_name; a.lastToolAt = performance.now(); a.awaiting = false;
        const burn = (e.tokens?.in || 0) + (e.tokens?.out || 0);
        a.heat = Math.min(1, a.heat + (burn ? burn / 9000 : 0.05));
        a.tokensTotal = (a.tokensTotal || 0) + burn;
        a.opCount = (a.opCount || 0) + 1;
        this.stats.tokens += burn;
        this._touch(a, 800);
        const short = e.file ? ' ' + e.file.split('/').pop() : '';
        this._recent(a, `${e.tool_name || 'tool'}${short}${burn ? ` · ${burn} tok` : ''}`, { tool: e.tool_name, file: e.file || null });
        if (e.tool_name) fx.push({ type: 'float', nodeId: agentKey, text: verbFor(e.tool_name), color: '#8fe9ff' });
        if (e.todos) this.stats.todos = e.todos;
        touchFile(e.file, 1600, `${e.tool_name || 'touched'} · ${agentId === 'main' ? 'main' : agentId}`);
        break;
      }
      case 'file.changed': {
        const a = ensureAgent();
        const fid = touchFile(e.file, 2000, `edited · ${agentId === 'main' ? 'main' : agentId}`);
        this._recent(a, `edited ${(e.file || '').split('/').pop()}`, { tool: 'Edit', file: e.file || null });
        if (fid) fx.push({ type: 'bloom', nodeId: fid, mag: 0.8 });
        break;
      }
      case 'permission.req': {
        const a = ensureAgent();
        a.awaiting = true;
        this._touch(a, 1400);
        this._recent(a, `awaiting permission: ${e.tool_name || ''}`, { tool: e.tool_name });
        fx.push({ type: 'gate', nodeId: agentKey, mag: 1 });
        break;
      }
      case 'permission.deny': {
        const a = ensureAgent();
        a.awaiting = false;
        this._recent(a, `permission denied: ${e.tool_name || ''}`, { tool: e.tool_name, err: true });
        fx.push({ type: 'ember', nodeId: agentKey, mag: 0.8 });
        break;
      }
      case 'tool.fail': {
        const a = ensureAgent();
        a.awaiting = false;
        a.opCount = (a.opCount || 0) + 1;
        this._touch(a, 700);
        this._recent(a, `failed: ${e.tool_name || 'tool'}${e.file ? ' ' + e.file.split('/').pop() : ''}`, { tool: e.tool_name, file: e.file || null, err: true });
        fx.push({ type: 'ember', nodeId: agentKey, mag: 0.9 });
        break;
      }
      case 'compact':
      case 'compact.done': {
        const s = this._ensureSession(sid, e);
        this._touch(s, 1400);
        if (e.kind === 'compact') this.stats.compactions += 1;
        fx.push({ type: 'shockwave', nodeId: sessionNodeId, mag: 1 });
        break;
      }
      case 'notification': {
        if (e.message) {
          this.stats.notifications.unshift({ t: Date.now(), text: e.message });
          if (this.stats.notifications.length > 6) this.stats.notifications.pop();
          fx.push({ type: 'toast', text: e.message });
        }
        break;
      }
      case 'task.created': {
        const s = this._ensureSession(sid, e);
        this._touch(s, 900);
        break;
      }
      case 'task.completed': {
        const s = this._ensureSession(sid, e);
        this._touch(s, 1500);
        fx.push({ type: 'confetti', nodeId: sessionNodeId, mag: 1 });
        fx.push({ type: 'shake', mag: 1 });
        break;
      }
      // A single turn ended (Claude Code fires Stop after EVERY assistant turn, not just at the very
      // end). Idle this session's agents — but keep them alive & clickable, do NOT kill the graph.
      case 'turn.end': {
        for (const n of this.nodes) if (n.kind === 'agent' && n.sessionId === sid) n.pulseUntil = 0;
        break;
      }
      case 'session.end': {
        for (const n of this.nodes) if (n.kind === 'agent' && n.sessionId === sid) n.dead = true;
        break;
      }
      default:
        break;
    }

    this._afterApply(e, sid);
    return fx;
  }

  _afterApply(e, sid) {
    // record repo/dir from cwd; only use it as the session label until a prompt gives a better one
    if (e.cwd) {
      const s = this.nodesById.get(this._sessionKey(sid));
      if (s) { const name = e.cwd.split('/').filter(Boolean).pop(); s.repo = name; s.sessionId = sid; s.cwd = e.cwd; if (!s.namedByPrompt) s.label = name || 'session'; }
    }

    if (this.groomEnabled) this.groom();

    const liveAgents = this.nodes.filter((n) => n.kind === 'agent' && !n.dead);
    this.stats.agents = liveAgents.length;
    this.stats.files = this.nodes.filter((n) => n.kind === 'file').length;
    this.stats.sessions = this.sessions.size || (this.nodes.some((n) => n.kind === 'session') ? 1 : 0);
    this.stats.session = this.session_id;
    this.stats.source = e.agent || this.stats.source || 'sim';
    const byType = {};
    for (const a of liveAgents) byType[a.agentType] = (byType[a.agentType] || 0) + 1;
    this.stats.byType = byType;
  }
}
