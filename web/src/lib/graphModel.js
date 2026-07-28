// Reduces the normalized event stream into a live { nodes, links } graph.
// Node objects are STABLE references (react-force-graph preserves positions across refreshes).
// apply() returns visual "effects" (bursts/shake) for the renderer to play this frame.

export class GraphModel {
  constructor() {
    this.reset();
  }

  reset(session_id = null) {
    this.session_id = session_id;
    this.nodesById = new Map();
    this.linksByKey = new Map();
    this.nodes = [];
    this.links = [];
    this.stats = { tokens: 0, events: 0, agents: 0, files: 0, startedAt: null, session: session_id, tools: {}, prompt: null, source: null, byType: {} };
  }

  _node(id, init) {
    let n = this.nodesById.get(id);
    if (!n) {
      n = { id, heat: 0, born: performance.now(), lastActive: performance.now(), pulseUntil: 0, dead: false, ...init };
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

  // returns array of effects: { type:'confetti'|'ember'|'bloom'|'shake', nodeId?, mag? }
  apply(e) {
    const fx = [];
    this.stats.events += 1;

    // New session => fresh world (keeps the demo clean each cycle).
    if (e.kind === 'session.start') {
      this.reset(e.session_id);
      this.stats.startedAt = e.ts;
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
      // link to parent (main) or to session
      const parent = e.parent_id ? `agent:${e.parent_id}` : sessionNodeId;
      if (this.nodesById.has(parent) || parent === sessionNodeId) {
        if (!this.nodesById.has(sessionNodeId)) this._node(sessionNodeId, { kind: 'session', label: 'session' });
        this._link(parent, agentKey, 'spawn');
      }
      if (created) fx.push({ type: 'bloom', nodeId: agentKey, mag: 0.6 });
      return a;
    };

    switch (e.kind) {
      case 'prompt': {
        const s = this._node(sessionNodeId, { kind: 'session', label: 'session' });
        this._touch(s, 1200);
        this.stats.prompt = e.raw?.prompt || e.raw?.user_prompt || e.raw?.message || this.stats.prompt;
        break;
      }
      case 'subagent.start': {
        const a = ensureAgent();
        this._touch(a, 1400);
        fx.push({ type: 'bloom', nodeId: agentKey, mag: 1 });
        break;
      }
      case 'subagent.stop': {
        const a = this.nodesById.get(agentKey);
        if (a) { a.dead = true; a.pulseUntil = 0; }
        break;
      }
      case 'tool.pre': {
        const a = ensureAgent();
        a.lastTool = e.tool_name;
        a.lastToolAt = performance.now();
        if (e.tool_name) this.stats.tools[e.tool_name] = (this.stats.tools[e.tool_name] || 0) + 1;
        this._touch(a, 900);
        const l = this._link(e.parent_id ? `agent:${e.parent_id}` : sessionNodeId, agentKey, 'spawn');
        l.activeUntil = performance.now() + 900;
        fx.push({ type: 'ripple', nodeId: agentKey, mag: 0.5 });
        break;
      }
      case 'tool.post': {
        const a = ensureAgent();
        a.lastTool = e.tool_name;
        a.lastToolAt = performance.now();
        const burn = (e.tokens?.in || 0) + (e.tokens?.out || 0);
        a.heat = Math.min(1, a.heat + burn / 9000);
        a.tokensTotal = (a.tokensTotal || 0) + burn;
        this.stats.tokens += burn;
        this._touch(a, 800);
        if (e.file) {
          const fid = `file:${e.file}`;
          const f = this._node(fid, { kind: 'file', label: e.file.split('/').pop(), path: e.file });
          this._touch(f, 1600);
          const l = this._link(agentKey, fid, 'touch');
          l.activeUntil = performance.now() + 1200;
        }
        break;
      }
      case 'file.changed': {
        const a = ensureAgent();
        const fid = `file:${e.file}`;
        const f = this._node(fid, { kind: 'file', label: (e.file || 'file').split('/').pop(), path: e.file });
        this._touch(f, 2000);
        this._link(agentKey, fid, 'touch').activeUntil = performance.now() + 1500;
        fx.push({ type: 'bloom', nodeId: fid, mag: 0.8 });
        break;
      }
      case 'tool.fail': {
        const a = ensureAgent();
        this._touch(a, 600);
        fx.push({ type: 'ember', nodeId: agentKey, mag: 1 });
        fx.push({ type: 'shake', mag: 0.6 });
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

    // recompute cheap stats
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
