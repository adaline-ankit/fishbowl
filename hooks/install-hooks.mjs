#!/usr/bin/env node
// Merge Fishbowl's http hooks into ~/.claude/settings.json so real Claude Code sessions
// stream into the live view. Idempotent, makes a timestamped backup first.
// Observer-only: the receiver always returns {continue:true} and never blocks Claude.
//
// Run:  node hooks/install-hooks.mjs        (or: npm run install-hooks)
// Undo: restore the printed .bak file, or remove the http entries pointing at /hook.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = process.env.FISHBOWL_PORT || 5757;
const URL = `http://localhost:${PORT}/hook`;
const EVENTS = [
  'SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
  'SubagentStart', 'SubagentStop', 'TaskCreated', 'TaskCompleted', 'FileChanged', 'PreCompact', 'Stop',
];

const settingsPath = path.join(os.homedir(), '.claude', 'settings.json');

let settings = {};
if (fs.existsSync(settingsPath)) {
  try { settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8')); }
  catch { console.error(`✗ ${settingsPath} is not valid JSON — fix it first, aborting.`); process.exit(1); }
  const bak = `${settingsPath}.fishbowl-${Date.now()}.bak`;
  fs.copyFileSync(settingsPath, bak);
  console.log(`• backup written: ${bak}`);
} else {
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  console.log(`• creating new ${settingsPath}`);
}

settings.hooks ||= {};
let added = 0;
for (const ev of EVENTS) {
  settings.hooks[ev] ||= [];
  const already = JSON.stringify(settings.hooks[ev]).includes(URL);
  if (!already) {
    settings.hooks[ev].push({ hooks: [{ type: 'http', url: URL }] });
    added += 1;
  }
}

fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
console.log(`✓ Fishbowl hooks installed (${added} added) → ${URL}`);
console.log('  Start Fishbowl (npm run dev) then run any Claude Code session to watch it live.');
