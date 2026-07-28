// Map a native Claude Code / Codex payload into Fishbowl's common event schema.
// See SPEC.md §5.2. The UI only ever sees the normalized shape.

let _seq = 0;
export function nextId() {
  _seq += 1;
  return `evt_${Date.now().toString(36)}_${_seq.toString(36)}`;
}

// Claude Code hook event → common kind.
const CC_KIND = {
  SessionStart: 'session.start',
  UserPromptSubmit: 'prompt',
  PreToolUse: 'tool.pre',
  PostToolUse: 'tool.post',
  PostToolUseFailure: 'tool.fail',
  SubagentStart: 'subagent.start',
  SubagentStop: 'subagent.stop',
  TaskCreated: 'task.created',
  TaskCompleted: 'task.completed',
  FileChanged: 'file.changed',
  PreCompact: 'compact',
  PostCompact: 'compact.done',
  PermissionRequest: 'permission.req',
  PermissionDenied: 'permission.deny',
  Notification: 'notification',
  Stop: 'session.end',
};

export function fromClaudeHook(p = {}) {
  const kind = CC_KIND[p.hook_event_name] || 'notification';
  const file =
    p.tool_input?.file_path || p.tool_input?.path || p.file_path || null;
  // TodoWrite carries the live task list — surface it as a quest log
  const todos =
    p.tool_name === 'TodoWrite' ? (p.tool_input?.todos || null) : null;
  return {
    id: nextId(),
    ts: Date.now(),
    agent: 'claude',
    session_id: p.session_id || 'unknown',
    kind,
    agent_id: p.agent_id || 'main',
    agent_type: p.agent_id && p.agent_id !== 'main' ? (p.agent_type || 'subagent') : 'main',
    parent_id: p.agent_id && p.agent_id !== 'main' ? 'main' : null,
    tool_name: p.tool_name || null,
    file,
    cwd: p.cwd || null,
    effort: p.effort?.level || p.effort || null,
    tokens: p.tokens || null,
    todos,
    message: p.message || p.notification || null,
    status: p.hook_event_name === 'PostToolUseFailure' || p.hook_event_name === 'PermissionDenied' ? 'error' : 'ok',
    raw: p,
  };
}

// Codex rollout JSONL line → common event (flat; no subagents).
export function fromCodexRollout(line = {}) {
  const item = line.RolloutItem || line.item || {};
  const type = item.type || 'notification';
  const kindMap = {
    session_meta: 'session.start',
    user_prompt: 'prompt',
    tool_call: 'tool.pre',
    tool_result: 'tool.post',
    api_error: 'tool.fail',
  };
  return {
    id: nextId(),
    ts: line.timestamp ? Date.parse(line.timestamp) || Date.now() : Date.now(),
    agent: 'codex',
    session_id: line.session_id || line.id || 'codex',
    kind: kindMap[type] || 'notification',
    agent_id: 'main',
    agent_type: 'main',
    parent_id: null,
    tool_name: item.tool || item.name || null,
    file: item.path || null,
    cwd: line.cwd || null,
    effort: null,
    tokens: item.token_usage || null,
    todos: null,
    message: null,
    status: type === 'api_error' ? 'error' : 'ok',
    raw: line,
  };
}
