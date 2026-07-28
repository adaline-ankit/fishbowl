import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toolGlyph } from '../lib/palette.js';

export default function Tooltip({ hover }) {
  return (
    <AnimatePresence>
      {hover && hover.node && (
        <motion.div
          className="tooltip glass"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.12 }}
          style={{ left: hover.x + 14, top: hover.y + 14 }}
        >
          <div className="tt-kind">{hover.node.kind}</div>
          <div className="tt-label">{hover.node.path || hover.node.label || hover.node.id}</div>
          {hover.node.kind === 'agent' && (
            <div className="tt-rows">
              {hover.node.agentType && <div><span>type</span>{hover.node.agentType}</div>}
              {hover.node.lastTool && <div><span>tool</span>{toolGlyph(hover.node.lastTool)} {hover.node.lastTool}</div>}
              <div><span>heat</span>{Math.round((hover.node.heat || 0) * 100)}%</div>
              {hover.node.dead && <div className="tt-dead">stopped</div>}
            </div>
          )}
          {hover.node.hiddenCount > 0 && (
            <div className="tt-rows"><div><span>hidden</span>+{hover.node.hiddenCount} · dbl-click to expand</div></div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
