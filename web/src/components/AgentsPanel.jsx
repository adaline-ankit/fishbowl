import React, { useEffect, useState } from 'react';
import { agentColor, toolGlyph } from '../lib/palette.js';

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n || 0)}`);

// Live roster of agents: current tool, token burn, heat, status. Max signal, small footprint.
export default function AgentsPanel({ nodes, stats }) {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 700);
    return () => clearInterval(id);
  }, []);

  const now = performance.now();
  const agents = nodes
    .filter((n) => n.kind === 'agent')
    .sort((a, b) => (b.tokensTotal || 0) - (a.tokensTotal || 0))
    .slice(0, 8);

  const topTools = Object.entries(stats.tools || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  if (agents.length === 0) return null;

  return (
    <div className="agents glass">
      <div className="agents-head">agents <span>{agents.filter((a) => !a.dead).length} live</span></div>
      <div className="agents-list">
        {agents.map((a) => {
          const working = !a.dead && now < (a.pulseUntil || 0);
          const status = a.dead ? 'stopped' : working ? 'working' : 'idle';
          const showTool = a.lastTool && now - (a.lastToolAt || 0) < 2500;
          const c = agentColor(a.agentType);
          return (
            <div className={`agent-row ${status}`} key={a.id}>
              <span className="ar-dot" style={{ background: c, boxShadow: working ? `0 0 8px ${c}` : 'none' }} />
              <span className="ar-name">{a.label}</span>
              <span className="ar-tool">{showTool ? `${toolGlyph(a.lastTool)} ${a.lastTool}` : status}</span>
              <span className="ar-tok">{fmt(a.tokensTotal)}</span>
              <span className="ar-heat"><i style={{ width: `${Math.round((a.heat || 0) * 100)}%`, background: c }} /></span>
            </div>
          );
        })}
      </div>
      {topTools.length > 0 && (
        <div className="tool-bars">
          {topTools.map(([t, n]) => {
            const max = topTools[0][1] || 1;
            return (
              <div className="tool-bar" key={t}>
                <span className="tb-name">{toolGlyph(t)} {t.length > 12 ? t.slice(0, 11) + '…' : t}</span>
                <span className="tb-track"><i style={{ width: `${Math.round((n / max) * 100)}%` }} /></span>
                <span className="tb-n">{n}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
