import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// The agent's live TodoWrite list, rendered as a gamified quest log.
const ICON = { completed: '✓', in_progress: '◐', pending: '○' };

export default function QuestLog({ todos }) {
  if (!todos || todos.length === 0) return null;
  const done = todos.filter((t) => t.status === 'completed').length;
  return (
    <div className="quests glass">
      <div className="quests-head">
        quest log <span>{done}/{todos.length}</span>
      </div>
      <ul className="quests-list">
        <AnimatePresence initial={false}>
          {todos.map((t, i) => (
            <motion.li
              key={t.content || i}
              className={`quest ${t.status}`}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
            >
              <span className="quest-icon">{ICON[t.status] || '○'}</span>
              <span className="quest-text">{t.content}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
