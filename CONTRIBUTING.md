# Contributing to Fishbowl

Thanks for wanting to make the fishbowl more fun 🐠. This is a small, hackable codebase — jump in.

## Dev setup

```bash
npm run install:all   # root + web deps
npm run dev           # server (with simulator) + web UI on :5173
```

The simulator (`server/sim.mjs`) emits a realistic multi-agent session on a loop, so you can
develop the whole UI with **zero** real sessions. To test real events, `npm run install-hooks`
and run a `claude` session.

## Project layout

```
server/          zero-dep Node: SSE bus, /hook receiver, event normalizer, simulator
  server.mjs     HTTP + SSE + POST /hook
  normalize.mjs  native Claude Code / Codex payload → common event schema
  sim.mjs        fake multi-agent session generator
web/src/
  App.jsx        composition + SSE→graph reducer wiring
  lib/graphModel.js   events → { nodes, links } (stable node objects; returns visual effects)
  lib/useEventStream.js  SSE → ref buffer → requestAnimationFrame flush (never setState per event)
  components/World.jsx   react-force-graph-2d + custom draw (glow/pulse/halo) + particle bursts
  components/{HUD,AgentsPanel,Ticker,Legend,Tooltip,Starfield}.jsx
  lib/palette.js  color language, file-extension tints, tool glyphs
hooks/           install-hooks.mjs + settings snippet
```

## Guidelines

- **Perf:** never `setState` per event — buffer and flush on `requestAnimationFrame` (see `useEventStream`).
- **Node identity:** keep graph node objects stable across refreshes so `react-force-graph` preserves positions.
- **Fun is the bar.** New visuals should make the session more *alive* and legible, not busier.
- **Local-first:** never send session content off the machine.
- Match the existing style (ES modules, small functions, no heavy deps).

## Good first issues

- New agent-type visuals / colors, more tool glyphs
- Codex rollout-JSONL tailer (`server/tail-codex.mjs`)
- Time-scrubber / replay from the event buffer
- Sound design (spawn/tool/success/fail blips, toggleable)
- Creature personalities (mood ← session state)

## PRs

Keep them focused. Include a before/after screenshot or clip for any visual change — it's a
visualizer, so we review with our eyes. Be kind. 🐠
