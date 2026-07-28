---
description: Launch the Fishbowl live agent visualizer and open it in the browser
allowed-tools: Bash
---

Start Fishbowl (the local server + web UI) from the installed plugin directory, then tell
me to open it. The plugin's hooks already stream this and every Claude Code session into it.

Launching:

!`cd "${CLAUDE_PLUGIN_ROOT}" && (npm run install:all >/tmp/fishbowl-install.log 2>&1 || true) && (nohup npm run dev >/tmp/fishbowl.log 2>&1 &) && sleep 3 && (curl -s -o /dev/null -w 'server %{http_code}\n' http://localhost:5757/health || true) && echo "Fishbowl is live → open http://localhost:5173"`

Now tell the user: **Fishbowl is running at http://localhost:5173** — open it and watch your
agents swim. It's already receiving events from this session. To stop it later, kill the
process on port 5757 / 5173. If nothing appears, a built-in simulator will start automatically.
