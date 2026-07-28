import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { agentColor, fileColor, toolGlyph } from '../lib/palette.js';

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n || 0)}`);
const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 1 ? 'now' : `${s}s ago`; };

// Click a node → inspect it. Files offer "open in editor" deep links (VS Code / Cursor).
export default function NodeDetail({ node, onClose }) {
  const isFile = node?.kind === 'file';
  const isAgent = node?.kind === 'agent';
  const color = node ? (node.kind === 'session' ? '#FFD36E' : isFile ? fileColor(node.path) : agentColor(node.agentType)) : '#fff';
  const abs = isFile && node.path ? (node.cwd ? `${node.cwd}/${node.path}` : node.path) : null;
  const status = isAgent ? (node.awaiting ? 'awaiting permission' : node.dead ? 'stopped' : performance.now() < (node.pulseUntil || 0) ? 'working' : 'idle') : null;

  return (
    <AnimatePresence>
      {node && (
        <motion.div
          className="detail glass"
          initial={{ x: 340, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 340, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        >
          <div className="detail-head">
            <span className="detail-dot" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
            <span className="detail-kind">{node.kind}</span>
            <button className="detail-close" onClick={onClose}>×</button>
          </div>
          <div className="detail-title">{node.path || node.label || node.id}</div>

          <div className="detail-rows">
            {node.kind === 'session' && node.repo && <Row k="repo" v={node.repo} />}
            {node.kind === 'session' && node.sessionId && <Row k="id" v={String(node.sessionId).slice(0, 12)} />}
            {isAgent && <Row k="status" v={status} />}
            {isAgent && node.agentType && <Row k="type" v={node.agentType} />}
            {isAgent && node.effort && <Row k="thinking" v={node.effort} />}
            {isAgent && node.lastTool && <Row k="last tool" v={`${toolGlyph(node.lastTool)} ${node.lastTool}`} />}
            {isAgent && <Row k="tokens" v={fmt(node.tokensTotal)} />}
            {isAgent && <Row k="heat" v={`${Math.round((node.heat || 0) * 100)}%`} />}
            {isFile && <Row k="language" v={(node.path || '').split('.').pop()} />}
          </div>

          {node.kind === 'prompt' && node.fullPrompt && (
            <div className="detail-prompt">{node.fullPrompt}</div>
          )}

          {isAgent && node.recent?.length > 0 && (
            <>
              <div className="detail-sub">commands ({node.recent.length})</div>
              <ul className="detail-steps scroll">
                {node.recent.map((s, i) => (
                  <li key={i}><span>{ago(s.t)}</span>{s.text}</li>
                ))}
              </ul>
            </>
          )}

          {isFile && (
            <div className="detail-actions">
              {abs ? (
                <>
                  <a className="detail-btn" href={`vscode://file/${abs}`}>Open in VS Code</a>
                  <a className="detail-btn" href={`cursor://file/${abs}`}>Open in Cursor</a>
                </>
              ) : (
                <div className="detail-note">path only (simulated session)</div>
              )}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ k, v }) {
  return <div className="detail-row"><span>{k}</span><b>{v}</b></div>;
}
