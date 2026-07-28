---
description: Open the Fishbowl live agent visualizer in the browser (builds + starts it if needed)
allowed-tools: Bash
---

Make sure Fishbowl is built and running, then **open it in the browser/preview pane** so the user
can watch this session live. The plugin's MCP server usually already started the server; this also
covers the standalone case and builds the UI on first run.

Run this to ensure the built UI + a running server on port 5757:

!`ROOT="${CLAUDE_PLUGIN_ROOT:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"; cd "$ROOT" && ([ -d web/dist ] || (npm run install:all && npm run build)) >/tmp/fishbowl-build.log 2>&1; (curl -s -o /dev/null http://localhost:5757/health 2>/dev/null && echo "server already up") || (nohup node server/server.mjs >/tmp/fishbowl.log 2>&1 & sleep 2; echo "server started"); curl -s http://localhost:5757/health`

Then **open `http://localhost:5757` in the browser pane** (use your browser / preview tool — do not
just print the URL) so the user immediately sees the living graph. Tell them: *Fishbowl is live —
every event in this session is streaming in.* If the graph looks empty at first, a built-in
simulator starts on its own.
