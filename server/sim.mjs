// Fake multi-agent Claude Code session generator.
// Emits a realistic, lively session (incl. permissions, compaction, notifications, effort,
// and a TodoWrite quest log) so Fishbowl is mesmerizing with ZERO setup.
//
// It YIELDS to real activity: pass isRealActive() and the sim pauses whenever a real Claude
// Code session is sending events, so your real session is never drowned out by random data.

import { nextId } from './normalize.mjs';

const FILES = [
  'src/auth/login.py', 'src/auth/tokens.py', 'src/api/routes.py',
  'src/api/handlers.py', 'src/db/models.py', 'src/db/migrations.py',
  'src/utils/cache.py', 'src/utils/logging.py', 'tests/test_auth.py',
  'tests/test_api.py', 'web/App.tsx', 'web/hooks.ts', 'README.md',
  'src/services/payments.py', 'src/services/email.py',
];
const TOOLS = ['Read', 'Grep', 'Edit', 'Bash', 'Write', 'Glob'];
const SUBAGENT_TYPES = ['explorer', 'reviewer', 'tester', 'refactorer', 'security'];
const EFFORTS = ['low', 'medium', 'high', 'max'];
const NOTES = ['context window at 60%', 'rate limit backoff 2s', 'checkpoint saved', 'running test suite'];

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const ri = (min, max) => Math.floor(min + Math.random() * (max - min));

export function startSim(emit, isRealActive = () => false) {
  let running = true;
  let timer = null;
  const sleep = (ms) => new Promise((r) => { timer = setTimeout(r, ms); });

  // one stable demo session (persistence-first model keeps sessions, so don't spawn a new id per cycle)
  const session_id = 'sim_demo';
  function buildSession() {
    const subs = Array.from({ length: ri(2, 6) }, (_, i) => ({ id: `sub_${i + 1}`, type: rnd(SUBAGENT_TYPES) }));
    const seq = [];
    const push = (e, gap = ri(350, 850)) => seq.push({ e, gap });
    const base = (over) => ({
      id: nextId(), ts: Date.now(), agent: 'sim', session_id,
      agent_id: 'main', agent_type: 'main', parent_id: null,
      tool_name: null, file: null, tokens: null, effort: null, todos: null, message: null, status: 'ok', ...over,
    });
    const todos = [
      { content: 'Map the auth module', status: 'pending' },
      { content: 'Fix token refresh bug', status: 'pending' },
      { content: 'Add regression tests', status: 'pending' },
      { content: 'Review for security', status: 'pending' },
    ];

    push(base({ kind: 'session.start' }), 400);
    push(base({ kind: 'prompt', message: 'fix the token refresh bug and harden auth' }), 500);
    push(base({ kind: 'tool.post', tool_name: 'TodoWrite', todos: todos.map((t) => ({ ...t })) }), 500);
    for (let i = 0; i < ri(2, 4); i++) {
      const tool = rnd(['Read', 'Grep', 'Glob']); const file = rnd(FILES);
      push(base({ kind: 'tool.pre', tool_name: tool, file, effort: rnd(EFFORTS) }), 300);
      push(base({ kind: 'tool.post', tool_name: tool, file, tokens: { in: ri(200, 1200), out: ri(50, 400) } }), 350);
    }
    todos[0].status = 'completed';
    push(base({ kind: 'tool.post', tool_name: 'TodoWrite', todos: todos.map((t) => ({ ...t })) }), 400);
    for (const s of subs) push(base({ kind: 'subagent.start', agent_id: s.id, agent_type: s.type, parent_id: 'main', effort: rnd(EFFORTS) }), ri(150, 400));
    push(base({ kind: 'task.created' }), 300);
    push(base({ kind: 'notification', message: rnd(NOTES) }), 300);
    const gateSub = rnd(subs);
    push(base({ kind: 'permission.req', agent_id: gateSub.id, agent_type: gateSub.type, parent_id: 'main', tool_name: 'Bash' }), 900);

    const work = [];
    for (const s of subs) { const n = ri(3, 7); for (let i = 0; i < n; i++) work.push(s); }
    for (let i = work.length - 1; i > 0; i--) { const j = ri(0, i + 1); [work[i], work[j]] = [work[j], work[i]]; }
    let compacted = false;
    work.forEach((s, idx) => {
      const tool = rnd(TOOLS); const file = rnd(FILES); const heavy = Math.random() < 0.25;
      push(base({ kind: 'tool.pre', agent_id: s.id, agent_type: s.type, parent_id: 'main', tool_name: tool, file, effort: rnd(EFFORTS) }), ri(120, 400));
      if (Math.random() < 0.07) {
        push(base({ kind: 'tool.fail', agent_id: s.id, agent_type: s.type, parent_id: 'main', tool_name: tool, file, status: 'error' }), ri(200, 500));
      } else {
        push(base({ kind: 'tool.post', agent_id: s.id, agent_type: s.type, parent_id: 'main', tool_name: tool, file, tokens: { in: ri(300, heavy ? 8000 : 2000), out: ri(100, heavy ? 3000 : 800) } }), ri(150, 450));
        if (tool === 'Edit' || tool === 'Write') push(base({ kind: 'file.changed', agent_id: s.id, agent_type: s.type, parent_id: 'main', file }), 200);
      }
      if (!compacted && idx === Math.floor(work.length / 2)) {
        compacted = true;
        push(base({ kind: 'compact', message: 'compacting context' }), 500);
        todos[1].status = 'completed'; todos[2].status = 'in_progress';
        push(base({ kind: 'tool.post', tool_name: 'TodoWrite', todos: todos.map((t) => ({ ...t })) }), 400);
      }
    });
    todos.forEach((t) => (t.status = 'completed'));
    push(base({ kind: 'tool.post', tool_name: 'TodoWrite', todos: todos.map((t) => ({ ...t })) }), 400);
    for (const s of subs) push(base({ kind: 'subagent.stop', agent_id: s.id, agent_type: s.type, parent_id: 'main' }), ri(120, 350));
    push(base({ kind: 'task.completed' }), 500);
    push(base({ kind: 'session.end' }), 1600);
    return seq;
  }

  async function loop() {
    while (running) {
      // yield to real sessions — never emit while a real one is active
      while (running && isRealActive()) await sleep(1500);
      if (!running) return;
      const seq = buildSession();
      for (const { e, gap } of seq) {
        if (!running) return;
        if (isRealActive()) break; // a real session started — abandon this sim session
        e.ts = Date.now();
        emit(e);
        await sleep(gap);
      }
      await sleep(2500);
    }
  }

  loop();
  return () => { running = false; if (timer) clearTimeout(timer); };
}
