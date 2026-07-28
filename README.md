<div align="center">

# 🐠 Fishbowl

### Watch your Claude Code & Codex agents work — live.

A real-time, **genuinely fun**, local-first god-view of what's happening *inside* your
agent sessions. Agents are living creatures in a glowing world: they **spawn**, **pulse**
while working, **swim to files** they touch, **burn hot** on heavy work, **🎉 on task done**,
and **ember-out** on failure.

Every other agent-observability tool is a debugging console — waterfalls, span trees, Grafana.
Fishbowl is the opposite: a living world you actually enjoy watching while you wait.

[![license](https://img.shields.io/badge/license-MIT-8fe9ff)](./LICENSE)
[![node](https://img.shields.io/badge/node-%E2%89%A518-7CFF9B)](https://nodejs.org)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-B388FF)](./CONTRIBUTING.md)
![local-first](https://img.shields.io/badge/local--first-no%20cloud-FFD36E)

![Fishbowl demo](./assets/demo.gif)

*Live multi-agent session — spawns, working halos, token burn, file blooms, task-done confetti.*
▶ **[Watch the full-quality MP4](./assets/demo.mp4)**

</div>

---

## Why

The whole agent-observability category is *serious*: LangSmith, Langfuse, AgentOps, Grafana —
dashboards you inspect, not worlds you enjoy. The only playful signals in the market are a
corner mascot and Anthropic's hidden `/buddy` Tamagotchi. Nobody made the delightful thing *be*
the monitor. **Fishbowl fills that gap:** real-time, framework-agnostic, beautiful, local-first.

It shines brightest on **multi-agent** runs (swarms, subagents, `Task` fan-out) where the session
is genuinely graph-shaped — but a single agent is still a living creature swimming around your repo.

## Quickstart

```bash
git clone https://github.com/adaline-ankit/fishbowl
cd fishbowl
npm run install:all
npm run dev
```

Open **http://localhost:5173**. A built-in **simulator** starts immediately, so it's alive with
zero setup — no hooks, no config. (That's also how you decide in 10 seconds whether it's fun. It is.)

Prefer a single self-contained process (no Vite, built UI served straight from the server)?

```bash
npm start        # builds the UI, then serves everything at http://localhost:5757
```

## Watch your real Claude Code sessions

```bash
npm run install-hooks     # merges observer-only http hooks into ~/.claude/settings.json (backs up first)
```

Then start Fishbowl (`npm run dev`) and run any `claude` session in another terminal — events stream
in live. The receiver is **observer-only**: it always returns `{continue:true}` and never blocks or
slows Claude. Verified on real sessions incl. **parallel `Task` subagents** (they appear as a spawning
swarm). To undo, restore the printed `.bak`, or merge `hooks/settings.snippet.json` yourself.

When the simulator is on (standalone dev), it **yields to your real session** — sim events pause the
moment real hooks arrive, so the demo never mixes with or drowns out your actual run.

> **Codex** support is in progress: a rollout-JSONL normalizer ships in `server/normalize.mjs`
> (flat, no subagent tree — by design), but the live tailer isn't wired into the server yet.
> **Claude Code is the fully-working path today.**

## Or install it as a Claude Code plugin (deep integration)

The plugin wires everything so you never touch config:

```
/plugin marketplace add adaline-ankit/fishbowl
/plugin install fishbowl
/fishbowl
```

- **Hooks auto-wired** — observer hooks stream every session in (no editing `settings.json`).
- **Server auto-starts** — a bundled MCP server boots the Fishbowl server when the plugin loads.
- **`/fishbowl` opens it for you** — builds the UI on first run and opens the living graph right in
  your Claude Code browser pane. Nothing to start by hand.
- **Real-only view** — the plugin starts with the simulator **off** (`FISHBOWL_SIM=0` in `.mcp.json`),
  so you watch just your actual session. Want the demo world? Run standalone with `npm run dev`.

It still runs **locally** — Fishbowl reads your local session data and, for privacy, never sends it
off your machine. The plugin just removes all the setup so it feels built-in.

## What you can see

| | |
|---|---|
| 🌐 **living graph** | session → agents → files, force-directed, curved thought-particle links |
| 💫 **working halo** | rotating arc + fast pulse on any agent currently running a tool |
| 🔧 **tool glyphs** | 📖 Read · ✎ Edit · ❯ Bash · 🔍 Grep · 🔌 MCP float above the working agent |
| 🔥 **token heat** | node size + glow scale with tokens burned; per-node token labels |
| 🌱 **file blooms** | files bloom when edited, tinted **by language** (`.py`/`.ts`/`.json`/`.md`…) |
| 🎉 / 🔴 | confetti + screen-shake on task-done, ember burst on failure |
| 📊 **agents panel** | live roster: each agent's current tool, token total, heat bar, status |
| 📈 **HUD** | agents · files · tok/s · tokens · events · ~cost · events/s sparkline · per-type chips |
| 📡 **live feed** | scrolling, color-coded event ticker |
| ℹ️ **hover / click** | hover → type / tool / heat; click a node → inspect drawer + open file in editor |
| ⏱️ **timeline replay** | every prompt is a marker — click to **replay** that chapter and watch it unfold again |
| 🎭 **skins** | render nodes as glowing **lights**, **emoji**, or **memes/GIFs** (Giphy key or paste a URL) |
| 🎬 **cinematic mode** | press **F** — chrome fades, just watch the swarm |

## How it works

```
Claude Code ──http hooks──────┐
Fake simulator ───────────────┤→ normalize → SSE /events → EventSource
Codex ··rollout JSONL (WIP)···┘        │                        │
                                   (server/)          buffer in ref → flush on rAF
                                                               │
                                             react-force-graph-2d living world
                                             + framer-motion + glow + particles
```

*(Codex path dotted = normalizer present, live tailer not yet wired in.)*

- **`server/`** — zero-dependency Node server: SSE bus + Claude Code `/hook` receiver + simulator.
- **`web/`** — Vite + React + `react-force-graph-2d`; custom canvas draw (glow/pulse/halo) + particle bursts.
- Reuses the proven hook→server→stream pattern from
  [disler/claude-code-hooks-multi-agent-observability](https://github.com/disler/claude-code-hooks-multi-agent-observability).

## Config

| env | default | meaning |
|---|---|---|
| `FISHBOWL_PORT` | `5757` | server port |
| `FISHBOWL_SIM` | on (plugin: **off**) | `0` disables the built-in simulator; the Claude Code plugin sets `0` so you only see your real session |
| `FISHBOWL_HOOKS` | on | `0` ignores live hooks (clean sim-only view / recording) |
| `FISHBOWL_SERVER` | `http://localhost:5757` | where the web dev-proxy points |

## Privacy

100% local. No telemetry, nothing phones home. Session content (code, prompts) stays on your
machine — transcript/rollout files are read locally and never transmitted.

## Roadmap

See [SPEC.md](./SPEC.md) for the full design + competitive landscape. Shipped recently: timeline
replay, emoji/meme skins, cinematic mode, infinite-session grooming. Next up: live Giphy search UI,
sound design, creature personalities (the `/buddy` mechanic), swarm-as-boids, 3D nebula view.

## Contributing

PRs welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md). Good first issues: new agent-type visuals,
more tool glyphs, Codex tailer polish, sound design.

## License

[MIT](./LICENSE) · built with [Claude Code](https://claude.com/claude-code).
