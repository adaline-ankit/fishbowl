import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const META = {
  'session.start': { s: '▶', c: '#FFD36E' },
  prompt: { s: '✎', c: '#8fe9ff' },
  'tool.pre': { s: '·', c: '#7f8bb0' },
  'tool.post': { s: '✓', c: '#7CFF9B' },
  'tool.fail': { s: '✗', c: '#FF5A5A' },
  'subagent.start': { s: '✦', c: '#57E0FF' },
  'subagent.stop': { s: '◦', c: '#7f8bb0' },
  'task.created': { s: '◆', c: '#B388FF' },
  'task.completed': { s: '🎉', c: '#7CFF9B' },
  'file.changed': { s: '✎', c: '#7CFF9B' },
  'permission.req': { s: '🔒', c: '#FFD36E' },
  'permission.deny': { s: '⛔', c: '#FF5A5A' },
  compact: { s: '🗜', c: '#8fe9ff' },
  'compact.done': { s: '🗜', c: '#8fe9ff' },
  'turn.end': { s: '↵', c: '#7f8bb0' },
  'session.end': { s: '⏹', c: '#7f8bb0' },
  notification: { s: '•', c: '#7f8bb0' },
};

function label(e) {
  const who = !e.agent_id || e.agent_id === 'main' ? 'main' : `${e.agent_type || 'sub'}·${e.agent_id}`;
  const bits = [who];
  if (e.tool_name) bits.push(e.tool_name);
  if (e.file) bits.push(e.file.split('/').pop());
  if (!e.tool_name && !e.file) bits.push(e.message || e.kind.replace('.', ' '));
  return bits.join('  ');
}

export default function Ticker({ events }) {
  return (
    <div className="ticker glass">
      <div className="ticker-head">live feed</div>
      <ul className="ticker-list">
        <AnimatePresence initial={false}>
          {events.map((e) => {
            const m = META[e.kind] || META.notification;
            return (
              <motion.li
                key={e.id}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                <span className="tk-sym" style={{ color: m.c }}>{m.s}</span>
                <span className="tk-txt">{label(e)}</span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
