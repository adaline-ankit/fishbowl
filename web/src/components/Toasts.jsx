import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Transient notification toasts (Claude Code Notification events).
export default function Toasts({ items }) {
  return (
    <div className="toasts">
      <AnimatePresence initial={false}>
        {items.slice(0, 3).map((n) => (
          <motion.div
            key={n.t}
            className="toast glass"
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            <span className="toast-dot" />
            {n.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
