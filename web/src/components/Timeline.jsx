import React from 'react';

// The session as a revisitable chain: one marker per prompt/session. Click to replay that chapter.
const KIND_ICON = { session: '▶', prompt: '✎' };

export default function Timeline({ chapters, replayId, onSelect, onLive }) {
  if (!chapters || chapters.length === 0) return null;
  return (
    <div className="timeline glass">
      <div className="tl-rail">
        {chapters.map((c) => (
          <button
            key={c.id}
            className={`tl-chapter ${replayId === c.id ? 'active' : ''}`}
            onClick={() => onSelect(c)}
            title={c.label}
          >
            <span className="tl-icon">{KIND_ICON[c.kind] || '•'}</span>
            <span className="tl-label">{c.label.length > 26 ? c.label.slice(0, 25) + '…' : c.label}</span>
            <span className="tl-count">{c.events.length}</span>
          </button>
        ))}
      </div>
      <button className={`tl-live ${replayId ? '' : 'on'}`} onClick={onLive}>
        <span className="tl-live-dot" /> LIVE
      </button>
    </div>
  );
}
