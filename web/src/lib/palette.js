// Fishbowl color language (SPEC §5.4). Dark neon; state legible in ~1s.
export const BG = '#0a0b12';

export const AGENT_COLORS = {
  main: '#FFE8C2',
  explorer: '#57E0FF',
  reviewer: '#B388FF',
  tester: '#7CFF9B',
  refactorer: '#FFB86B',
  security: '#FF6E9C',
  subagent: '#9AE6FF',
};
export const AGENT_TYPES = ['main', 'explorer', 'reviewer', 'tester', 'refactorer', 'security'];

export const SESSION_COLOR = '#FFD36E';
export const DIR_COLOR = '#8AA0D8';
export const FILE_COLOR = '#7CFF9B';
export const FAIL_COLOR = '#FF5A5A';
export const SUCCESS_COLOR = '#7CFF9B';

// file-extension tints so the constellation reads by language at a glance
const EXT_COLORS = {
  py: '#7CFF9B', ts: '#57E0FF', tsx: '#57E0FF', js: '#FFD36E', jsx: '#FFD36E',
  json: '#FFB86B', md: '#9AA7CC', css: '#FF6E9C', html: '#FF9D3C', rs: '#FF7A5C',
  go: '#5BE1E6', sql: '#C0A6FF', yml: '#B0BFE6', yaml: '#B0BFE6', sh: '#8fe9ff',
};
export function fileColor(path) {
  if (!path) return FILE_COLOR;
  const ext = path.split('.').pop().toLowerCase();
  return EXT_COLORS[ext] || FILE_COLOR;
}

// tool glyphs shown floating on a working agent
export const TOOL_GLYPH = {
  Read: '📖', Edit: '✎', Write: '✍', Bash: '❯', Grep: '🔍', Glob: '✦',
  Task: '⌘', WebFetch: '🌐', WebSearch: '🔎',
};
export function toolGlyph(tool) {
  if (!tool) return '';
  if (TOOL_GLYPH[tool]) return TOOL_GLYPH[tool];
  if (tool.startsWith('mcp__')) return '🔌';
  return '·';
}

// Compact tool name for floating labels / tickers: mcp__Claude_Browser__computer -> "computer".
export function shortTool(tool) {
  if (!tool) return '';
  if (tool.startsWith('mcp__')) {
    const parts = tool.split('__').filter(Boolean);
    return parts[parts.length - 1] || tool;
  }
  return tool;
}

// The live verb Claude Code shows while a tool runs ("Reading…", "Editing…"). Shown ON the active
// edge so you can read what the agent is doing to a file at a glance, like the CC status line.
const TOOL_VERB = {
  Read: 'reading', Edit: 'editing', MultiEdit: 'editing', Write: 'writing', NotebookEdit: 'editing',
  Bash: 'running', BashOutput: 'running', Grep: 'searching', Glob: 'finding', LS: 'listing',
  Task: 'delegating', WebFetch: 'fetching', WebSearch: 'searching', TodoWrite: 'planning',
  Read_file: 'reading',
};
export function verbFor(tool) {
  if (!tool) return 'working';
  if (TOOL_VERB[tool]) return TOOL_VERB[tool];
  if (tool.startsWith('mcp__')) return 'calling';
  return 'working';
}

export function agentColor(type) {
  return AGENT_COLORS[type] || AGENT_COLORS.subagent;
}

// ---- Skins: nodes can render as emoji or memes/GIFs instead of lights ----
const EMOJI = {
  session: '🌟', main: '🧠', explorer: '🔭', reviewer: '🧐', tester: '🧪',
  refactorer: '🔧', security: '🛡️', subagent: '🤖',
};
const FILE_EMOJI = { py: '🐍', ts: '🟦', tsx: '⚛️', js: '💛', json: '📦', md: '📝', css: '🎨', html: '🌐', sh: '🐚', go: '🐹', rs: '🦀' };
export function emojiFor(node) {
  if (node.kind === 'session') return EMOJI.session;
  if (node.kind === 'prompt') return '💬';
  if (node.kind === 'dir') return node.collapsedView ? '📦' : '📁';
  if (node.kind === 'file') return FILE_EMOJI[(node.path || '').split('.').pop()] || '📄';
  return EMOJI[node.agentType] || EMOJI.subagent;
}

// default GIF search terms per node type (used by the meme skin's Giphy search)
export const MEME_TERMS = {
  session: 'star', main: 'robot brain', explorer: 'searching', reviewer: 'thinking',
  tester: 'science lab', refactorer: 'fixing', security: 'shield guard', subagent: 'robot', file: 'document',
};
export function memeTermFor(node) {
  if (node.kind === 'session') return MEME_TERMS.session;
  if (node.kind === 'file') return MEME_TERMS.file;
  return MEME_TERMS[node.agentType] || MEME_TERMS.subagent;
}
