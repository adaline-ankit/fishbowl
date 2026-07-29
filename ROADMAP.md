# Fishbowl — Researched Roadmap: gamifying Claude Code

Companion to [SPEC.md](./SPEC.md). This captures the **research** behind the next phase —
turning more of what Claude Code actually does into a fun, legible, gamified visual — plus the
connectors we reuse so we never rebuild plumbing.

## Where we are (shipped)
Multi-session persistent graph · session picker (named by first prompt/repo) · prompt-chain
branching · directory grouping + double-click collapse · click-to-inspect with full per-agent
command history · timeline replay · skins (lights / emoji / Giphy memes) · cinematic mode ·
hide-stopped · live action verbs on edges · infinite-session-safe (persistence-first).

## Connectors we reuse (don't rebuild)
Researched capture surfaces — everything below is **derivable from the hook payload we already
receive**, so new visuals are UI-only:

- **Claude Code hooks** (primary) — `~30` events; payload carries `tool_name`, `tool_input`
  (incl. `old_string`/`new_string` for Edit → diff size), `tool_response` (Bash output → test
  results), `agent_id`/`agent_type`, `effort`, `permission_mode`, `cwd`, `tokens`, `session_id`.
  Docs: https://code.claude.com/docs/en/hooks · `Stop` = turn boundary (not session end).
- **OpenTelemetry / OTLP** — `claude_code.token.usage` (input/output/**cacheRead**/cacheCreation),
  `cost.usage`, `lines_of_code.count`, `commit.count`, `mcp_server_connection`, `permission_mode_changed`.
  Enable via `CLAUDE_CODE_ENABLE_TELEMETRY=1`. https://code.claude.com/docs/en/monitoring-usage
- **Reused OSS**: capture pattern from
  [disler/claude-code-hooks-multi-agent-observability](https://github.com/disler/claude-code-hooks-multi-agent-observability);
  multi-agent payload normalization idea from [o11y-dev/opentelemetry-hooks](https://github.com/o11y-dev/opentelemetry-hooks).
- **Render**: [react-force-graph](https://github.com/vasturiano/react-force-graph) (canvas) + DOM
  overlay for animated GIF nodes (canvas can't animate GIFs).
- **Memes/GIFs**: Giphy (`rating=g`, CORS-ok, "Powered by GIPHY") / Tenor / Twemoji (no-key emoji).
- **Fun/juice canon**: "Juice it or Lose it", canvas-confetti, Tone.js/Howler (muted by default).

## Signal → fun visual catalog (from hooks we already get)
| Signal | Source in payload | Gamified visual | Effort |
|---|---|---|---|
| **+/− lines changed** | `Edit.tool_input` old vs new; `Write.content` | files pulse bigger/smaller, floating `+42 / −7`, session "lines changed" score | S |
| **Web reach-out** | tool_name `WebFetch`/`WebSearch` | beam to a glowing 🌐 globe node ("casting a line to the net") | S |
| **MCP servers** | tool_name `mcp__<server>__<tool>` | each server = an orbiting 🔌 satellite the agent plugs into | S |
| **Test results** | `Bash.tool_response` (parse PASS/FAIL) | green ✅ shower / red ❌; live `tests 12✓ 1✗` scoreboard | M |
| **Cache efficiency** | `tokens.cacheRead` vs `.input` | cache hits = free green sparkles, fresh = hot; "cache ninja" % meter | M |
| **Context fill → compaction** | event cadence / token growth | a "context tank" filling toward the compaction shockwave | M |
| **Permission / trust mode** | `permission_mode` | shield badge on the session (plan / acceptEdits / bypass) | S |
| **Model per agent** | SessionStart `model` | crown/color per model — "Opus is driving" | S |
| **Git commits** | `Bash` `git commit …` | commit firework + a branch that grows | M |
| **Tool latency** | pre→post timing | slow tools strain; fast ones leave zippy trails | S |

## Gamification layer
- 🔥 **combo/streak** — consecutive successful ops build a multiplier; an error breaks it
- 🎖️ **achievements** (localStorage) — "100 tools", "zero-error run", "cache ninja >90%",
  "5-agent swarm", "boss refactor (50+ files)"
- 🆙 **XP + level-ups** — agents grow/crown as they work; level-up = flash + chime
- 🔊 **sound** — tasteful blips/chimes, **muted by default**, one mute toggle

## Prioritized next build
1. **+/− line diffs** (S) — visceral real code impact; files breathe with every edit.
2. **Web 🌐 + MCP 🔌 nodes** (S) — makes "reaching outside the repo" visible and cool.
3. **Combo/streak + score + a few achievements** (M) — the dopamine loop that makes watching addictive.
4. Cache-ninja meter, context-fill tank, sound — fast-follows.

## North star
Fun is the moat. Every new signal must make the session more **alive and legible**, never busier.
Local-first, private, framework-agnostic. Watching your agents work should feel like a game.
