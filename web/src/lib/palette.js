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

export function agentColor(type) {
  return AGENT_COLORS[type] || AGENT_COLORS.subagent;
}
