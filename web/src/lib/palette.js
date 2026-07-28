// Fishbowl color language (SPEC §5.4). Dark neon; state is legible in ~1s.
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

export const SESSION_COLOR = '#FFD36E';
export const FILE_COLOR = '#7CFF9B';
export const FAIL_COLOR = '#FF5A5A';
export const SUCCESS_COLOR = '#7CFF9B';

export function agentColor(type) {
  return AGENT_COLORS[type] || AGENT_COLORS.subagent;
}
