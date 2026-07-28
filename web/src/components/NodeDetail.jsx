import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { agentColor, fileColor, toolGlyph } from '../lib/palette.js';

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n || 0)}`);
const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 1 ? 'now' : s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ago`; };

// Click a node → inspect it. Operations are expandable/collapsible, filterable by tool, and each
// row expands to its full text. Files offer "open in editor" deep links (VS Code / Cursor).
export default function NodeDetail({ node, onClose, onPick, collapsed = false, onToggleCollapse }) {
  const [showOps, setShowOps] = useState(true);   // the "hide / show operations" toggle
  const [openRow, setOpenRow] = useState(-1);      // which op row is expanded to full text
  const [filter, setFilter] = useState(null);      // filter ops by tool

  // reset the expand/filter state whenever a different node is inspected
  useEffect(() => { setShowOps(true); setOpenRow(-1); setFilter(null); }, [node?.id]);

  const isFile = node?.kind === 'file';
  const isAgent = node?.kind === 'agent';
  const isSession = node?.kind === 'session';
  const isDir = node?.kind === 'dir';
  const canCollapse = isSession || isAgent || isDir;
  const color = node ? (isSession ? '#FFD36E' : isDir ? '#8AA0D8' : isFile ? fileColor(node.path) : node.kind === 'prompt' ? '#B388FF' : agentColor(node.agentType)) : '#fff';
  const abs = isFile && node?.path ? (node.cwd ? `${node.cwd}/${node.path}` : node.path) : null;
  const status = isAgent ? (node.awaiting ? 'awaiting permission' : node.dead ? 'stopped' : performance.now() < (node.pulseUntil || 0) ? 'working' : 'idle') : null;

  // unique tools present in this node's operation log → filter chips
  const tools = useMemo(() => {
    const set = new Map();
    for (const r of node?.recent || []) { const k = r.tool || '·'; set.set(k, (set.get(k) || 0) + 1); }
    return [...set.entries()].sort((a, b) => b[1] - a[1]);
  }, [node]);

  const ops = useMemo(() => (node?.recent || []).filter((r) => !filter || (r.tool || '·') === filter), [node, filter]);

  return (
    <AnimatePresence onExitComplete={() => { setOpenRow(-1); setFilter(null); }}>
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
            {isAgent && status && <span className={`detail-badge st-${status.split(' ')[0]}`}>{status}</span>}
            <button className="detail-close" onClick={onClose}>×</button>
          </div>
          <div className="detail-title" title={node.path || node.label || node.id}>{node.path || node.label || node.id}</div>

          <div className="detail-rows">
            {isSession && node.repo && <Row k="repo" v={node.repo} />}
            {isSession && node.sessionId && <Row k="id" v={String(node.sessionId).slice(0, 12)} />}
            {isAgent && node.agentType && <Row k="type" v={node.agentType} />}
            {isAgent && node.effort && <Row k="thinking" v={node.effort} />}
            {isAgent && node.lastTool && <Row k="last tool" v={`${toolGlyph(node.lastTool)} ${node.lastTool}`} />}
            {isAgent && (node.tokensTotal > 0) && <Row k="tokens" v={fmt(node.tokensTotal)} />}
            {isAgent && <Row k="operations" v={String((node.recent || []).length)} />}
            {isAgent && <Row k="heat" v={<Heat v={node.heat || 0} c={color} />} />}
            {isFile && <Row k="language" v={(node.path || '').split('.').pop()} />}
            {isFile && <Row k="touches" v={String((node.recent || []).length)} />}
            {isDir && node.path && <Row k="path" v={node.path} />}
            {(canCollapse && (node.hiddenCount > 0)) && <Row k="hidden" v={`${node.hiddenCount} node${node.hiddenCount === 1 ? '' : 's'}`} />}
          </div>

          {canCollapse && onToggleCollapse && (
            <button className="detail-collapse-btn" onClick={onToggleCollapse}>
              {collapsed ? `⊞  expand${node.hiddenCount ? ` (${node.hiddenCount})` : ''}` : '⊟  collapse children'}
            </button>
          )}

          {node.kind === 'prompt' && node.fullPrompt && (
            <div className="detail-prompt">{node.fullPrompt}</div>
          )}

          {/* the interactive, expandable operation log — the fun part */}
          {(node.recent || []).length > 0 && (
            <>
              <button className="detail-sub detail-sub-btn" onClick={() => setShowOps((s) => !s)}>
                <span className={`chev ${showOps ? 'open' : ''}`}>▸</span>
                {isFile ? 'touched by' : isDir ? 'activity' : 'operations'} ({(node.recent || []).length})
                <span className="detail-sub-hint">{showOps ? 'hide' : 'show'}</span>
              </button>

              <AnimatePresence initial={false}>
                {showOps && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    style={{ overflow: 'hidden' }}
                  >
                    {tools.length > 1 && (
                      <div className="op-filters">
                        <button className={`op-chip ${!filter ? 'on' : ''}`} onClick={() => setFilter(null)}>all</button>
                        {tools.map(([t, n]) => (
                          <button key={t} className={`op-chip ${filter === t ? 'on' : ''}`} onClick={() => setFilter(filter === t ? null : t)}>
                            {toolGlyph(t)} {t}<i>{n}</i>
                          </button>
                        ))}
                      </div>
                    )}
                    <ul className="detail-steps scroll">
                      {ops.map((s, i) => {
                        const open = openRow === i;
                        return (
                          <li
                            key={i}
                            className={`${s.err ? 'op-err' : ''} ${open ? 'op-open' : ''}`}
                            onClick={() => { setOpenRow(open ? -1 : i); if (s.file && onPick) onPick({ kind: 'file', path: s.file }); }}
                            title={s.file || 'click to expand'}
                          >
                            <span className="op-glyph" style={{ color: s.err ? '#FF5A5A' : '#8fe9ff' }}>{s.tool ? toolGlyph(s.tool) : '·'}</span>
                            <span className={`op-txt ${open ? 'full' : ''}`}>{s.text}</span>
                            <span className="op-time">{ago(s.t)}</span>
                          </li>
                        );
                      })}
                      {ops.length === 0 && <li className="op-empty">no {filter} operations</li>}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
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

function Heat({ v, c }) {
  return (
    <span className="heat-wrap">
      <span className="heat-bar"><i style={{ width: `${Math.round(v * 100)}%`, background: c, boxShadow: `0 0 8px ${c}` }} /></span>
      <span className="heat-n">{Math.round(v * 100)}%</span>
    </span>
  );
}
