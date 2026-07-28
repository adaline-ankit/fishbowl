import React, { useEffect, useState } from 'react';

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`);

export default function HUD({ status, stats }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(stats.startedAt ? Math.max(0, Math.floor((Date.now() - stats.startedAt) / 1000)) : 0);
    }, 1000);
    return () => clearInterval(id);
  }, [stats.startedAt]);

  const cost = ((stats.tokens || 0) / 1_000_000) * 4; // rough $/Mtok blended

  return (
    <div className="hud glass">
      <div className="hud-title">
        <span className="logo">🐠 fishbowl</span>
        <span className={`dot ${status}`} />
        <span className="status-txt">{status}</span>
      </div>
      <div className="hud-grid">
        <Stat label="agents" value={stats.agents ?? 0} accent="#57E0FF" />
        <Stat label="files" value={stats.files ?? 0} accent="#7CFF9B" />
        <Stat label="tokens" value={fmt(stats.tokens ?? 0)} accent="#FFD36E" />
        <Stat label="events" value={fmt(stats.events ?? 0)} accent="#B388FF" />
        <Stat label="~cost" value={`$${cost.toFixed(3)}`} accent="#FF6E9C" />
        <Stat label="elapsed" value={`${elapsed}s`} accent="#FFE8C2" />
      </div>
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
