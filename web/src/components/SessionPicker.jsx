import React from 'react';

// Lists every real Claude Code session Fishbowl has captured (where /fishbowl:fishbowl ran).
// Click one to focus the view on just that session; "all" shows every session at once.
const rel = (ms) => {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
};

export default function SessionPicker({ sessions, focusSid, liveSid, onFocus }) {
  const real = sessions.filter((s) => s.source && s.source !== 'sim').sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0));
  const list = real.length ? real : sessions.sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0)); // fall back to sim demo
  if (list.length === 0) return null;
  return (
    <div className="sessionpicker glass">
      <div className="spk-head">sessions <span>{list.length}</span></div>
      <div className="spk-list">
        <button className={`spk-item all ${!focusSid ? 'active' : ''}`} onClick={() => onFocus(null)}>◎ all</button>
        {list.map((s) => (
          <button
            key={s.id}
            className={`spk-item ${focusSid === s.id ? 'active' : ''}`}
            onClick={() => onFocus(s.id)}
            title={`${s.name}\n${s.id}`}
          >
            <span className={`spk-dot ${s.id === liveSid ? 'live' : ''}`} />
            <span className="spk-name">{s.name || 'session'}</span>
            <span className="spk-time">{s.lastTs ? rel(s.lastTs) : ''}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
