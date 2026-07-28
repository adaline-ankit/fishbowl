// Map a native Claude Code / Codex payload into Fishbowl's common event schema.
// See SPEC.md §5.2. The UI only ever sees the normalized shape.

let _seq = 0;
export function nextId() {
  _seq += 1;
  return `evt_${Date.now().toString(36)}_${_seq.toString(36)}`;
}

// Claude Code hook payloads -> common event.
// hook_event_name examples: SessionStart, UserPromptSubmit, PreToolUse, PostToolUse,
// PostToolUseFailure, SubagentStart, SubagentStop, TaskCreated, TaskCompleted,
// FileChanged, PreCompact, Stop, Notification.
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
  Stop: 'session.end',
  Notification: 'notification',
};

export function fromClaudeHook(p = {}) {
  const kind = CC_KIND[p.hook_event_name] || 'notification';
  const file =
    p.tool_input?.file_path ||
    p.tool_input?.path ||
    p.file_path ||
    null;
  return {
    id: nextId(),
    ts: Date.now(),
    agent: 'claude',
    session_id: p.session_id || 'unknown',
    kind,
    agent_id: p.agent_id || 'main',
    agent_type: p.agent_type || (p.agent_id ? 'subagent' : 'main'),
    parent_id: p.agent_id && p.agent_id !== 'main' ? 'main' : null,
    tool_name: p.tool_name || null,
    file,
    tokens: p.tokens || null,
    status: p.hook_event_name === 'PostToolUseFailure' ? 'error' : 'ok',
    raw: p,
  };
}

// Codex rollout JSONL line -> common event (flat; no subagents).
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
    tokens: item.token_usage || null,
    status: type === 'api_error' ? 'error' : 'ok',
    raw: line,
  };
}
