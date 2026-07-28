# Fishbowl — Watch Your Agents Live

> A real-time, genuinely *fun* window into what's happening inside your Claude Code
> and Codex sessions. Agents are living creatures in a glowing world — they spawn,
> pulse, swim to files, burn hot on heavy work, celebrate on success, and ember-out
> on failure. **Fun is the product, not a mascot in the corner.**

Working name: **Fishbowl** (peer into the glass, watch the little guys work). Rename freely.

---

## 1. The one-sentence pitch

Every agent-observability tool today is a debugging console — waterfalls, span trees,
Grafana panels. Fishbowl is the opposite: a **living god-view** where you *enjoy watching
your agents work while you wait*, and can still see exactly what's going on.

## 2. Why this exists — the gap (researched)

The entire observability category is *serious*. Blunt findings from the competitive sweep:

- **Nobody makes it feel alive.** LangSmith, Langfuse, AgentOps, Arize Phoenix, Braintrust,
  W&B Weave, Helicone, Datadog LLM-Obs, LangGraph Studio, disler's monitor — all render a
  **diagram you inspect**, not a **world you enjoy**. Colored bars move. That's it.
- **Fun is bolted on, never the core.** The only two playful data points in the whole market:
  hoangsonww's corner "cute buddy" mascot, and Anthropic's *hidden* `/buddy` Tamagotchi
  (18 ASCII species, rarity tiers, shiny variants, LLM-generated "souls"). Both are decorations
  next to the real UI. Nobody made the delightful thing *be* the monitor.
- **Real-time + beautiful + framework-agnostic = empty cell.** LangGraph Studio is
  real-time+graph but IDE-ugly and LangChain-only. disler's is real-time+multi-agent but a dev
  timeline. Nothing is simultaneously live, beautiful/playful, and cross-tool.
- **Swarms are shown as swim-lanes / htop rows** — the least evocative possible metaphor for
  what is literally a swarm. Nobody renders a swarm *as a swarm* (fireflies, ants, fish, a hive).
- **All value is retrospective** ("trace back where it broke"). Nobody serves the *positive*
  emotional moment: watching your agents work while you wait.

**The white space:** a real-time, framework-agnostic, genuinely-beautiful living visual of
agents working — local-first, with personality. The `/buddy` leak proves the audience (and even
Anthropic) wants this; no monitoring tool has fused personality + live execution viz.

## 3. Who it's for

- **Primary:** developers running **multi-agent** Claude Code workflows (swarms, fleets, subagents,
  `onmc` swarm/crews) — where the session is genuinely graph-shaped and the visual earns itself.
- **Secondary:** anyone who wants to *see* what Claude Code is doing instead of staring at scrolling
  text; streamers/demoers who want an eye-candy "mission control" for a coding session.
- **Honest non-goal:** enterprise trace-debugging. We are not out-Langfuse-ing Langfuse. We win on
  delight, liveness, and local-first — not on span tables.

### The linear-session caveat (known, designed-around)
A *single-agent* session is mostly a straight line of tool calls → a boring vertical graph.
Fishbowl is designed for the **multi-agent** case where fan-out makes the world come alive.
For linear sessions we still make it fun (the single agent is a living creature swimming to files,
burning tokens, breathing) but the hero experience is a swarm.

## 4. Design principles (the moat is here)

1. **Alive, not annotated.** Physics, ambient motion, breathing/pulsing, glow. If it's static, it's wrong.
2. **Fun is the product.** Every event should be more satisfying to watch than it strictly needs to be
   ("give far more output than the input deserves" — the game-juice canon).
3. **Legible at a glance.** Color language: spawning=cyan, active=warm-white glow, success=green+confetti,
   fail=red→ember, idle=dim. You should *feel* the session's state in 1 second.
4. **A swarm looks like a swarm.** Parallel subagents converge on files like fireflies, not swim-lanes.
5. **Local-first & private.** Everything runs on localhost. Session content (code, prompts) never leaves
   the box. Content can be hashed (copy o11y-dev's SHA-256+length pattern) for a "safe screenshot" mode.
6. **Zero-setup delight.** Ships with a **fake-session simulator** so it's mesmerizing the instant you
   run it — before wiring a single real hook. (This is also how we prove "is it fun?" cheaply.)
7. **Steal the plumbing, spend the effort on feel.** Data capture is a solved problem; 100% of our
   energy goes into how it looks and moves.

## 5. Architecture

```
  ┌─────────────────┐     ┌──────────────────┐     ┌───────────────────┐
  │  CAPTURE         │ →   │  NORMALIZE +      │ →   │  RENDER            │
  │  (reuse OSS)     │ SSE │  STREAM (server)  │     │  (fun web UI)      │
  └─────────────────┘     └──────────────────┘     └───────────────────┘

  Claude Code ──http hooks──┐
  Codex ──rollout JSONL tail┤→ normalize to common event ─→ SQLite (buffer/replay)
  Fake simulator ───────────┘         shape                 └→ SSE /events ─→ EventSource
                                                                              ↓
                                                              buffer in ref → flush on rAF
                                                                              ↓
                                                              react-force-graph-2d (living world)
                                                              + framer-motion + glow + particles
```

### 5.1 Capture (reuse, don't build)
| Source | How | Real-time? | Notes |
|---|---|---|---|
| **Claude Code `http` hooks** (primary) | `settings.json` → one `{type:"http", url:"http://localhost:4317/hook"}` per event | Yes, per-event POST | Subagent-aware (`SubagentStart/Stop`, `TaskCreated/Completed`, `agent_id`, `agent_type`). Zero process spawn. Observer always returns `{"continue":true}`. |
| **Claude Code transcript JSONL** (fallback) | tail `~/.claude/projects/<dashified-cwd>/<session>.jsonl` | Yes (tailable) | Full fidelity + replay. Use when hooks not configured. |
| **Codex rollout JSONL** | tail `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`, key by session `id` | Yes (tailable) | **No hooks, subagent-blind.** Flat per-conversation stream only. |
| **Codex OTLP** (optional) | `~/.codex/config.toml` otlp-http block | ~seconds | Only for accurate token/cost; don't route interactive UI through it. |
| **Fake simulator** (built-in) | `server/sim.mjs` | Yes | Emits a realistic multi-agent session so the UI is alive with zero setup. |

**Fork target for the plumbing:** [`disler/claude-code-hooks-multi-agent-observability`](https://github.com/disler/claude-code-hooks-multi-agent-observability)
(MIT, ~1.5k★) already does hook→server→WebSocket→UI + SQLite + per-session color. We reuse its
capture/transport pattern and replace its dev-timeline UI with the living world.
Normalization idea from [`o11y-dev/opentelemetry-hooks`](https://github.com/o11y-dev/opentelemetry-hooks) (multi-agent payload adapters).

### 5.2 Normalized event schema (common shape at ingest)
```jsonc
{
  "id": "evt_01H...",            // ulid, monotonic
  "ts": 1750000000000,           // ms epoch
  "agent": "claude" | "codex" | "sim",
  "session_id": "abc123",
  "kind": "session.start" | "prompt" | "tool.pre" | "tool.post" | "tool.fail"
        | "subagent.start" | "subagent.stop" | "task.created" | "task.completed"
        | "file.changed" | "compact" | "session.end" | "notification",
  "agent_id": "main" | "sub_7",  // which creature
  "agent_type": "reviewer" | "explorer" | ...,
  "parent_id": "main" | null,    // spawn tree edge
  "tool_name": "Edit" | "Bash" | "Read" | ...,
  "file": "src/auth/login.py" | null,
  "tokens": { "in": 0, "out": 0, "cacheRead": 0 },
  "status": "ok" | "error" | null,
  "raw": { }                     // original payload (local-only)
}
```
Server maps each source's native payload → this shape. UI only ever sees this.

### 5.3 Stream
- **SSE** (`GET /events`, `text/event-stream`), not WebSocket — the stream is one-directional
  (server→UI), SSE auto-reconnects and needs no handshake. Add WebSocket later only if the UI must
  send control commands (pause/kill an agent).
- **SQLite** as durable buffer → replay on reconnect (`GET /events/recent?since=`), correct ordering.
- **POST `/hook`** receiver for Claude Code http hooks; **file tailers** for JSONL sources; **`/sim`**
  toggles the fake session.

### 5.4 Render — the living world
- **Graph engine:** [`react-force-graph-2d`](https://github.com/vasturiano/react-force-graph) (canvas).
  Incremental data mutation is first-class (spawn a node = push to array), the d3-force sim makes new
  nodes physically shove in (instant "alive"), `nodeCanvasObject`/`linkCanvasObject` give full draw
  control, `linkDirectionalParticles` = thought/energy flowing along edges for free.
  Optional later: `react-force-graph-3d` + UnrealBloom for a full nebula god-view.
- **Node model:**
  - session node (center, the "sun")
  - agent creatures (main + subagents), edge parent→child; **size = token burn**, **pulse = active**,
    color by state; a gentle "breathing" sine when idle
  - file nodes bloom when touched (Gource vibe), edge agent→file, fade over time
  - tool calls = brief satellite sparks / ripples on the acting creature (don't clutter the graph
    permanently)
- **Juice layer (this is the moat):**
  - **framer-motion** for HUD/overlay pops (spawn = spring scale 0→1, death = fade+shrink)
  - on-canvas glow via radial gradient + `shadowBlur`; pulse = sine radius; **screen-shake** = decaying
    random container translate on big events
  - **confetti/particle burst** (canvas or `tsparticles`) on `task.completed`; **ember/burn** on `tool.fail`
  - link particles speed/density scale with activity
- **Chrome (steal from threat maps + mission-control):** dark bg (#0a0b12), neon states, a **live
  incident-feed ticker** down the side, a **telemetry HUD** (tokens/sec, cost, active agents, elapsed),
  and a **time-scrubber** (steal AgentOps rewind) for replay.
- **Perf rule (critical):** never `setState` per event. Buffer events in a ref, flush to graph on a
  `requestAnimationFrame` loop; mutate the graphData object in a ref and call refresh. High event rates
  otherwise thrash React.

## 6. Feature roadmap

### MVP (Day 1–2) — "it's alive and it's fun"
- [ ] SSE server + normalized event bus + SQLite buffer
- [ ] **Fake simulator** emitting a realistic multi-agent session on a loop
- [ ] react-force-graph-2d living world: session→agents→files, spawn pops, pulse, glow, link particles
- [ ] Color state language + success confetti + fail ember
- [ ] Live event ticker + token/agent HUD
- [ ] One-command run (`npm run dev` → simulator + UI, zero config)

### v1 (Day 3–5) — "it's real"
- [ ] Claude Code `http` hook receiver + `install-hooks` script (writes settings.json snippet)
- [ ] Transcript JSONL tailer fallback
- [ ] Time-scrubber / replay from SQLite
- [ ] Multiple concurrent sessions (per-session color, switchable)
- [ ] Screen-shake + sound on big events (togg.leable)

### Stretch — "it's a toy people share"
- [ ] Codex rollout-JSONL tailer (flat stream, documented limits)
- [ ] **Personality layer:** each agent is a little creature with mood tied to state (idle/burning/erroring)
      — the `/buddy` + tama96 mechanic, but as the protagonist. Optional rarity/shiny on spawn.
- [ ] Swarm mode: render N parallel subagents as an actual swarm (boids/fireflies converging on files)
- [ ] 3D nebula god-view (react-force-graph-3d + bloom)
- [ ] "Safe screenshot" mode (hash file/prompt content) for streaming
- [ ] Export a session as a shareable animated replay (gif/mp4)

## 7. Tech stack (chosen, with reasons)

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node 24 (server), Vite + React 18 (web) | Available, boring-reliable, fast HMR |
| Graph | `react-force-graph-2d` | Best "living tree that grows"; incremental mutation + link particles native |
| Juice | `framer-motion` + canvas effects (+ optional `tsparticles`) | Cheapest high-delight; spring pops, bursts |
| Transport | SSE (`EventSource`) | One-directional, auto-reconnect, no handshake |
| Store | SQLite (`node:sqlite` or better-sqlite3) | Durable buffer + replay + ordering |
| Capture | Claude Code http hooks; JSONL tailers | Reuse proven pattern (disler); zero new plumbing |

## 8. Repo layout
```
fishbowl/
  SPEC.md              ← this file
  README.md
  LICENSE              (MIT)
  package.json         (root scripts: dev = server+web+sim)
  server/
    server.mjs         SSE + /hook receiver + event bus + (later) SQLite
    normalize.mjs      native payload → common event schema
    sim.mjs            fake multi-agent session generator
    tail-claude.mjs    (v1) transcript JSONL tailer
    tail-codex.mjs     (stretch) rollout JSONL tailer
  web/
    index.html
    vite.config.js
    package.json
    src/
      main.jsx
      App.jsx
      lib/useEventStream.js   SSE → ref buffer → rAF flush
      lib/graphModel.js       events → {nodes, links} reducer
      components/World.jsx     react-force-graph-2d + draw funcs (glow/pulse/particles)
      components/Ticker.jsx    live event feed
      components/HUD.jsx       tokens/agents/cost/elapsed
      style.css
  hooks/
    install-hooks.mjs   writes ~/.claude/settings.json http-hook snippet (with backup)
    settings.snippet.json
```

## 9. Risks & mitigations
| Risk | Mitigation |
|---|---|
| Linear session = boring graph | Target multi-agent; still make the single creature alive; simulator shows the hero case |
| "Fun" is subjective / might flop | Ship the simulator FIRST; judge fun in 10s before wiring real hooks |
| Observability is crowded | We don't compete on tables; local-first + delight is the wedge |
| Data capture not novel | Correct — reuse it; the value + the work is 100% the feel |
| Hook stalls Claude | Observer hooks always return `{"continue":true}`, low timeout, fast receiver |
| Codex subagent-blind | Document as flat-stream; don't fake a tree for Codex |
| Event-rate thrash | ref buffer + rAF flush, never per-event setState |
| Privacy (code/prompts) | localhost-only; optional content hashing; never ship raw off-box |

## 10. Prior art & what we steal (with sources)
- **Plumbing:** disler/claude-code-hooks-multi-agent-observability (hook→server→WS→UI, SQLite, per-session color)
- **Normalization:** o11y-dev/opentelemetry-hooks (multi-agent payload adapters, content hashing)
- **Living-tree vibe:** [Gource](https://gource.io) — files bloom as leaves, workers dart in to edit
- **Rewind/color language:** AgentOps waterfall (LLM=green, tool=yellow, error=red) + time-travel scrubber
- **Personality/rarity:** Anthropic `/buddy` Tamagotchi, tama96, tamagotchi-CLI (creature mood ← session state)
- **Live liveness:** LangGraph Studio (nodes fire live) — keep liveness, drop IDE chrome
- **God-view spectacle:** Kaspersky/Radware threat maps (dark bg, neon arcs, incident ticker)
- **Game juice:** "Juice it or Lose it" (squash/stretch, shake, particles, easing everywhere)

## 11. Licensing & privacy
- MIT. Local-first. No telemetry phones home. Content stays on localhost; hashing optional.
- Respect that transcript/rollout JSONL contain full code+prompts — never transmit off-box.

---

*Build order: MVP simulator+world first (prove fun), then real Claude Code hooks, then personality/swarm.*
