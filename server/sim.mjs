// Fake multi-agent Claude Code session generator.
// Emits a realistic, lively session on a loop so Fishbowl is mesmerizing with ZERO setup.
// This is also how we cheaply judge "is it fun?" before wiring real hooks.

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

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const ri = (min, max) => Math.floor(min + Math.random() * (max - min));

export function startSim(emit) {
  let running = true;
  let timer = null;

  async function runSession() {
    if (!running) return;
    const session_id = `sim_${Date.now().toString(36)}`;
    const subCount = ri(2, 6);
    const subs = Array.from({ length: subCount }, (_, i) => ({
      id: `sub_${i + 1}`,
      type: rnd(SUBAGENT_TYPES),
    }));

    const seq = [];
    const push = (e, gap = ri(350, 850)) => seq.push({ e, gap });

    const base = (over) => ({
      id: nextId(), ts: Date.now(), agent: 'sim', session_id,
      agent_id: 'main', agent_type: 'main', parent_id: null,
      tool_name: null, file: null, tokens: null, status: 'ok', ...over,
    });

    push(base({ kind: 'session.start' }), 400);
    push(base({ kind: 'prompt' }), 600);

    // main agent pokes around
    for (let i = 0; i < ri(2, 4); i++) {
      const tool = rnd(['Read', 'Grep', 'Glob']);
      const file = rnd(FILES);
      push(base({ kind: 'tool.pre', tool_name: tool, file }), 300);
      push(base({ kind: 'tool.post', tool_name: tool, file, tokens: { in: ri(200, 1200), out: ri(50, 400) } }), 350);
    }

    // spawn the swarm
    for (const s of subs) {
      push(base({ kind: 'subagent.start', agent_id: s.id, agent_type: s.type, parent_id: 'main' }), ri(150, 400));
    }
    push(base({ kind: 'task.created' }), 300);

    // subagents work in interleaved bursts
    const workItems = [];
    for (const s of subs) {
      const n = ri(3, 7);
      for (let i = 0; i < n; i++) workItems.push(s);
    }
    // shuffle
    for (let i = workItems.length - 1; i > 0; i--) {
      const j = ri(0, i + 1);
      [workItems[i], workItems[j]] = [workItems[j], workItems[i]];
    }
    for (const s of workItems) {
      const tool = rnd(TOOLS);
      const file = rnd(FILES);
      const heavy = Math.random() < 0.25;
      push(base({ kind: 'tool.pre', agent_id: s.id, agent_type: s.type, parent_id: 'main', tool_name: tool, file }), ri(120, 400));
      if (Math.random() < 0.08) {
        push(base({ kind: 'tool.fail', agent_id: s.id, agent_type: s.type, parent_id: 'main', tool_name: tool, file, status: 'error' }), ri(200, 500));
      } else {
        push(base({ kind: 'tool.post', agent_id: s.id, agent_type: s.type, parent_id: 'main', tool_name: tool, file, tokens: { in: ri(300, heavy ? 8000 : 2000), out: ri(100, heavy ? 3000 : 800) } }), ri(150, 450));
        if (tool === 'Edit' || tool === 'Write') {
          push(base({ kind: 'file.changed', agent_id: s.id, agent_type: s.type, parent_id: 'main', file }), 200);
        }
      }
    }

    // wind down
    for (const s of subs) {
      push(base({ kind: 'subagent.stop', agent_id: s.id, agent_type: s.type, parent_id: 'main' }), ri(120, 350));
    }
    push(base({ kind: 'task.completed' }), 500);
    push(base({ kind: 'session.end' }), 1500);

    // play the sequence with real timing
    for (const { e, gap } of seq) {
      if (!running) return;
      e.ts = Date.now();
      emit(e);
      await new Promise((r) => { timer = setTimeout(r, gap); });
    }
    // brief pause, then a fresh session
    await new Promise((r) => { timer = setTimeout(r, 2500); });
    runSession();
  }

  runSession();
  return () => { running = false; if (timer) clearTimeout(timer); };
}
