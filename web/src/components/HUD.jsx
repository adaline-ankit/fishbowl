import React, { useEffect, useRef, useState } from 'react';
import { agentColor } from '../lib/palette.js';

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`);
const SOURCE_LABEL = { sim: 'simulated', claude: 'claude code', codex: 'codex' };

export default function HUD({ status, stats }) {
  const [elapsed, setElapsed] = useState(0);
  const [tps, setTps] = useState(0);
  const prev = useRef({ tokens: 0, t: Date.now() });

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(stats.startedAt ? Math.max(0, Math.floor((Date.now() - stats.startedAt) / 1000)) : 0);
      const now = Date.now();
      const dt = (now - prev.current.t) / 1000;
      const dTok = (stats.tokens || 0) - prev.current.tokens;
      if (dt > 0) setTps(Math.max(0, Math.round(dTok / dt)));
      prev.current = { tokens: stats.tokens || 0, t: now };
    }, 1000);
    return () => clearInterval(id);
  }, [stats.startedAt, stats.tokens]);

  const cost = ((stats.tokens || 0) / 1_000_000) * 4;
  const byType = stats.byType || {};
  const types = Object.entries(byType).sort((a, b) => b[1] - a[1]);

  return (
    <div className="hud glass">
      <div className="hud-title">
        <span className="logo">🐠 fishbowl</span>
        <span className={`dot ${status}`} />
        <span className="status-txt">{status}</span>
        <span className="source-badge">{SOURCE_LABEL[stats.source] || 'idle'}</span>
      </div>
      <div className="hud-grid">
        <Stat label="agents" value={stats.agents ?? 0} accent="#57E0FF" />
        <Stat label="files" value={stats.files ?? 0} accent="#7CFF9B" />
        <Stat label="tok/s" value={fmt(tps)} accent="#8fe9ff" />
        <Stat label="tokens" value={fmt(stats.tokens ?? 0)} accent="#FFD36E" />
        <Stat label="events" value={fmt(stats.events ?? 0)} accent="#B388FF" />
        <Stat label="~cost" value={`$${cost.toFixed(3)}`} accent="#FF6E9C" />
      </div>
      {types.length > 0 && (
        <div className="type-legend">
          {types.map(([t, n]) => (
            <span className="type-chip" key={t}>
              <span className="chip-dot" style={{ background: agentColor(t), boxShadow: `0 0 6px ${agentColor(t)}` }} />
              {t}<span className="chip-n">{n}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="stat">
      <div className="stat-val" style={{ color: accent }}>{value}</div>
      <div className="stat-lbl">{label}</div>
    </div>
  );
}
