# 🐠 Fishbowl — watch your agents live

A real-time, genuinely **fun** window into what's happening inside your Claude Code (and
Codex) sessions. Agents are living creatures in a glowing world — they **spawn**, **pulse**
when working, **swim to files** they edit, **burn hot** on heavy work, **🎉 on task done**,
and **ember-out** on failure.

Every other agent-observability tool is a debugging console (waterfalls, span trees, Grafana).
Fishbowl is the opposite: a **living god-view you enjoy watching while you wait** — and can
still read at a glance. Fun is the product.

> Status: **MVP.** Ships with a built-in fake-session simulator, so it's alive the instant you
> run it — before wiring a single real hook.

## Quickstart

```bash
npm run install:all   # installs root + web deps
npm run dev           # starts server (with simulator) + web UI
```

Open **http://localhost:5173**. You'll immediately see a simulated multi-agent session:
a swarm spawns, pulses, edits files, and celebrates. No config needed.

## Wire it to REAL Claude Code sessions

The simulator proves the vibe; here's how to watch your actual sessions.

```bash
npm run install-hooks   # merges http hooks into ~/.claude/settings.json (makes a backup)
```

Then start Fishbowl (`npm run dev`) and run any Claude Code session in another terminal —
events stream in live. The receiver is **observer-only**: it always returns `{continue:true}`
and never blocks or slows Claude. To undo, restore the printed `.bak` file.

Prefer manual? Merge `hooks/settings.snippet.json` into `~/.claude/settings.json` yourself.

## How it works

```
Claude Code ──http hooks──┐
Codex ──rollout JSONL tail─┤→ normalize → SSE /events → EventSource
Fake simulator ───────────┘        │                        │
                                (server/)          buffer in ref → flush on rAF
                                                              │
                                            react-force-graph-2d living world
                                            + framer-motion + glow + particles
```

- **`server/`** — zero-dep Node server: SSE bus, Claude Code `/hook` receiver, fake simulator.
- **`web/`** — Vite + React + `react-force-graph-2d`. Custom canvas draw = glow / breathing /
  pulse; particle bursts for confetti (success) and embers (failure).
- Data capture reuses the proven hook→server→stream pattern from
  [disler/claude-code-hooks-multi-agent-observability](https://github.com/disler/claude-code-hooks-multi-agent-observability).

## Color language

| state | look |
|---|---|
| spawning | cyan bloom ring |
| active | warm-white glow, fast pulse |
| heavy work | bigger + hotter node |
| file edit | green file node blooms, agent swims to it |
| task done | 🎉 confetti burst + shake |
| failure | red ember burst |
| idle / stopped | dim, slow breathing |

## Config

| env | default | meaning |
|---|---|---|
| `FISHBOWL_PORT` | `5757` | server port |
| `FISHBOWL_SIM` | on | set `0` to disable the fake simulator |
| `FISHBOWL_SERVER` | `http://localhost:5757` | where the web dev-proxy points |

## Roadmap

See [SPEC.md](./SPEC.md) — full researched spec, competitive landscape, and the personality /
swarm / 3D-nebula stretch goals. Highlights next up: time-scrubber replay, real-hook polish,
creature-personality layer (the `/buddy` mechanic as the protagonist), and swarm-as-swarm boids.

## License

MIT. Local-first — session content never leaves your machine.
