// Reduces the normalized event stream into a live { nodes, links } graph.
// Node objects are STABLE references (react-force-graph preserves positions across refreshes).
// apply() returns visual "effects" (bursts/shake/gate/shockwave) for the renderer to play.

export class GraphModel {
  constructor(opts = {}) {
    this.groomEnabled = opts.groom !== false; // replay models set groom:false to keep full history
    this.reset();
  }

  reset(session_id = null) {
    this.session_id = session_id;
    this.currentPromptId = null; // prompts chain: session → p1 → p2 …; agents hang off the current prompt
    this.nodesById = new Map();
    this.linksByKey = new Map();
    this.nodes = [];
    this.links = [];
    this.stats = {
      tokens: 0, events: 0, agents: 0, files: 0, startedAt: null, session: session_id,
      tools: {}, prompt: null, source: null, byType: {}, todos: [], notifications: [], compactions: 0,
    };
  }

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

  _recent(n, text) {
    if (!text) return;
    n.recent.unshift({ t: Date.now(), text });
    if (n.recent.length > 300) n.recent.pop(); // keep full command history per agent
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

  // Persistence-first: KEEP everything a session did — files and (dimmed) stopped agents
  // stay so you can click an agent and see all its commands, and the graph grows over time.
  // Only a high safety cap trims the oldest files if a single session gets truly enormous.
  groom() {
    const MAX = 400;
    if (this.nodes.length > MAX) {
      const files = this.nodes.filter((n) => n.kind === 'file').sort((a, b) => (a.lastActive || 0) - (b.lastActive || 0));
      const over = this.nodes.length - MAX;
      for (let i = 0; i < Math.min(over, files.length); i++) this._remove(files[i].id);
    }
    this.stats.files = this.nodes.filter((n) => n.kind === 'file').length;
    this.stats.agents = this.nodes.filter((n) => n.kind === 'agent' && !n.dead).length;
  }

  // returns array of effects: { type, nodeId?, mag? }
  apply(e) {
    const fx = [];
    this.stats.events += 1;

    if (e.kind === 'session.start') {
      this.reset(e.session_id);
      this.stats.startedAt = e.ts;
      this.stats.source = e.agent;
      const s = this._node(`session:${e.session_id}`, { kind: 'session', label: 'session' });
      this._touch(s, 1500);
      return fx;
    }
    if (this.session_id == null && e.session_id) {
      this.reset(e.session_id);
      this.stats.startedAt = e.ts;
      this._node(`session:${e.session_id}`, { kind: 'session', label: 'session' });
    }

    const sessionNodeId = `session:${this.session_id}`;
    const agentKey = `agent:${e.agent_id || 'main'}`;

    const ensureAgent = () => {
      const created = !this.nodesById.has(agentKey);
      const a = this._node(agentKey, {
        kind: 'agent',
        label: e.agent_id === 'main' || !e.agent_id ? 'main' : `${e.agent_type || 'sub'}·${e.agent_id}`,
        agentType: e.agent_type || (e.agent_id && e.agent_id !== 'main' ? 'subagent' : 'main'),
      });
      if (e.effort) a.effort = e.effort;
      if (!this.nodesById.has(sessionNodeId)) this._node(sessionNodeId, { kind: 'session', label: 'session' });
      const parent = e.parent_id ? `agent:${e.parent_id}` : (this.currentPromptId && this.nodesById.has(`prompt:${this.currentPromptId}`) ? `prompt:${this.currentPromptId}` : sessionNodeId);
      if (this.nodesById.has(parent)) this._link(parent, agentKey, 'spawn');
      if (created) fx.push({ type: 'bloom', nodeId: agentKey, mag: 0.6 });
      return a;
    };

    switch (e.kind) {
      case 'prompt': {
        const s = this._node(sessionNodeId, { kind: 'session', label: 'session' });
        this._touch(s, 1200);
        const text = e.raw?.prompt || e.raw?.user_prompt || e.message || 'prompt';
        this.stats.prompt = text;
        // new prompt branches off the previous prompt (or the session) — the graph grows as a chain
        const pid = `prompt:${e.id}`;
        const p = this._node(pid, { kind: 'prompt', label: text.length > 22 ? text.slice(0, 21) + '…' : text, fullPrompt: text });
        this._touch(p, 1400);
        const from = this.currentPromptId ? `prompt:${this.currentPromptId}` : sessionNodeId;
        this._link(from, pid, 'chain');
        this.currentPromptId = e.id;
        break;
      }
      case 'subagent.start': {
        const a = ensureAgent();
        this._touch(a, 1400);
        this._recent(a, `spawned (${e.agent_type || 'subagent'})`);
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
        const parentId = e.parent_id ? `agent:${e.parent_id}` : (this.currentPromptId && this.nodesById.has(`prompt:${this.currentPromptId}`) ? `prompt:${this.currentPromptId}` : sessionNodeId);
        const l = this._link(parentId, agentKey, 'spawn');
        l.activeUntil = performance.now() + 900;
        fx.push({ type: 'ripple', nodeId: agentKey, mag: 0.5 });
        break;
      }
      case 'tool.post': {
        const a = ensureAgent();
        a.lastTool = e.tool_name; a.lastToolAt = performance.now(); a.awaiting = false;
        const burn = (e.tokens?.in || 0) + (e.tokens?.out || 0);
        a.heat = Math.min(1, a.heat + burn / 9000);
        a.tokensTotal = (a.tokensTotal || 0) + burn;
        this.stats.tokens += burn;
        this._touch(a, 800);
        this._recent(a, `${e.tool_name || 'tool'}${e.file ? ' ' + e.file.split('/').pop() : ''}${burn ? ` · ${burn} tok` : ''}`);
        if (e.tool_name) fx.push({ type: 'float', nodeId: agentKey, text: e.tool_name, color: '#8fe9ff' });
        if (e.todos) this.stats.todos = e.todos;
        if (e.file) {
          const fid = `file:${e.file}`;
          const f = this._node(fid, { kind: 'file', label: e.file.split('/').pop(), path: e.file, cwd: e.cwd || null });
          this._touch(f, 1600);
          this._link(agentKey, fid, 'touch').activeUntil = performance.now() + 1200;
        }
        break;
      }
      case 'file.changed': {
        const a = ensureAgent();
        const fid = `file:${e.file}`;
        const f = this._node(fid, { kind: 'file', label: (e.file || 'file').split('/').pop(), path: e.file, cwd: e.cwd || null });
        this._touch(f, 2000);
        this._link(agentKey, fid, 'touch').activeUntil = performance.now() + 1500;
        this._recent(a, `edited ${(e.file || '').split('/').pop()}`);
        fx.push({ type: 'bloom', nodeId: fid, mag: 0.8 });
        break;
      }
      case 'permission.req': {
        const a = ensureAgent();
        a.awaiting = true;
        this._touch(a, 1400);
        this._recent(a, `awaiting permission: ${e.tool_name || ''}`);
        fx.push({ type: 'gate', nodeId: agentKey, mag: 1 });
        break;
      }
      case 'permission.deny': {
        const a = ensureAgent();
        a.awaiting = false;
        this._recent(a, `permission denied: ${e.tool_name || ''}`);
        fx.push({ type: 'ember', nodeId: agentKey, mag: 0.8 });
        break;
      }
      case 'compact':
      case 'compact.done': {
        const s = this._node(sessionNodeId, { kind: 'session', label: 'session' });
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
        const s = this._node(sessionNodeId, { kind: 'session', label: 'session' });
        this._touch(s, 900);
        break;
      }
      case 'task.completed': {
        const s = this._node(sessionNodeId, { kind: 'session', label: 'session' });
        this._touch(s, 1500);
        fx.push({ type: 'confetti', nodeId: sessionNodeId, mag: 1 });
        fx.push({ type: 'shake', mag: 1 });
        break;
      }
      case 'session.end': {
        for (const n of this.nodes) if (n.kind === 'agent') n.dead = true;
        break;
      }
      default:
        break;
    }

    // name the session node after the repo/dir (from cwd) so real sessions are identifiable
    if (e.cwd) {
      const s = this.nodesById.get(sessionNodeId);
      if (s) { const name = e.cwd.split('/').filter(Boolean).pop(); s.label = name || 'session'; s.repo = name; s.sessionId = this.session_id; s.cwd = e.cwd; }
    }

    // safety cap only — persistence-first (see groom). disabled for replay models.
    if (this.groomEnabled) this.groom();

    const liveAgents = this.nodes.filter((n) => n.kind === 'agent' && !n.dead);
    this.stats.agents = liveAgents.length;
    this.stats.files = this.nodes.filter((n) => n.kind === 'file').length;
    this.stats.session = this.session_id;
    this.stats.source = e.agent || this.stats.source || 'sim';
    const byType = {};
    for (const a of liveAgents) byType[a.agentType] = (byType[a.agentType] || 0) + 1;
    this.stats.byType = byType;
    return fx;
  }
}
