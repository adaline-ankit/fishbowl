import React, { useEffect, useRef, useState } from 'react';
import { agentColor } from '../lib/palette.js';

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`);
const SOURCE_LABEL = { sim: 'simulated', claude: 'claude code', codex: 'codex' };

export default function HUD({ status, stats }) {
  const [elapsed, setElapsed] = useState(0);
  const [tps, setTps] = useState(0);
  const [eps, setEps] = useState(0);
  const prev = useRef({ tokens: 0, events: 0, t: Date.now() });
  const series = useRef(Array(48).fill(0));
  const spark = useRef(null);

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(stats.startedAt ? Math.max(0, Math.floor((Date.now() - stats.startedAt) / 1000)) : 0);
      const now = Date.now();
      const dt = (now - prev.current.t) / 1000;
      const dTok = (stats.tokens || 0) - prev.current.tokens;
      const dEv = (stats.events || 0) - prev.current.events;
      if (dt > 0) { setTps(Math.max(0, Math.round(dTok / dt))); setEps(Math.max(0, +(dEv / dt).toFixed(1))); }
      series.current.push(Math.max(0, dEv)); series.current.shift();
      prev.current = { tokens: stats.tokens || 0, events: stats.events || 0, t: now };
      drawSpark();
    }, 1000);
    return () => clearInterval(id);
  }, [stats.startedAt, stats.tokens, stats.events]);

  const drawSpark = () => {
    const c = spark.current; if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);
    const s = series.current, max = Math.max(4, ...s);
    const bw = w / s.length;
    for (let i = 0; i < s.length; i++) {
      const bh = (s[i] / max) * (h - 2);
      const x = i * bw, alpha = 0.25 + 0.75 * (i / s.length);
      ctx.fillStyle = `rgba(143,233,255,${alpha})`;
      ctx.fillRect(x, h - bh, Math.max(1, bw - 1), bh);
    }
  };

  const hasTokens = (stats.tokens || 0) > 0;
  const cost = ((stats.tokens || 0) / 1_000_000) * 4;
  const types = Object.entries(stats.byType || {}).sort((a, b) => b[1] - a[1]);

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
        <Stat label="sessions" value={stats.sessions ?? 0} accent="#FFD36E" />
        <Stat label="files" value={stats.files ?? 0} accent="#7CFF9B" />
        <Stat label="events" value={fmt(stats.events ?? 0)} accent="#B388FF" />
        <Stat label="ops/s" value={fmt(eps)} accent="#8fe9ff" />
        {hasTokens
          ? <Stat label="~cost" value={`$${cost.toFixed(3)}`} accent="#FF6E9C" />
          : <Stat label="tokens" value={fmt(stats.tokens ?? 0)} accent="#FF6E9C" />}
      </div>
      <div className="spark-row">
        <canvas ref={spark} width={224} height={26} className="spark" />
        <span className="spark-lbl">events/s · {elapsed}s</span>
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
