import React, { useState } from 'react';

const STATES = [
  { c: '#FFD36E', t: 'session' },
  { c: '#FFE8C2', t: 'main agent' },
  { c: '#57E0FF', t: 'subagent' },
  { c: '#7CFF9B', t: 'file (by language)' },
  { c: '#8fe9ff', t: 'thought flowing' },
  { c: '#FF5A5A', t: 'failure / ember' },
];

export default function Legend() {
  const [open, setOpen] = useState(false);
  return (
    <div className="legend glass">
      <button className="legend-head" onClick={() => setOpen((o) => !o)}>
        <span>legend</span>
        <span className="legend-caret">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="legend-body">
          {STATES.map((s) => (
            <div className="legend-row" key={s.t}>
              <span className="legend-dot" style={{ background: s.c, boxShadow: `0 0 6px ${s.c}` }} />
              {s.t}
            </div>
          ))}
          <div className="legend-note">size = token burn · pulse = working · ring = spawn/edit · 🎉 = task done</div>
        </div>
      )}
    </div>
  );
}
