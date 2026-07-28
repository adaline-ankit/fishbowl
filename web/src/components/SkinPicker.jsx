import React, { useState } from 'react';
import { MEME_TERMS } from '../lib/palette.js';

// Pick how nodes look: glowing lights (default), emoji, or memes/GIFs.
// Memes: use a free Giphy key to auto-pick a GIF per node type, or paste any GIF URL for all.
export default function SkinPicker({ skin, setSkin, memeUrls, setMemeUrls }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(() => localStorage.getItem('fb_giphy_key') || '');
  const [pasteUrl, setPasteUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pickSkin = (s) => { setSkin(s); if (s === 'meme') setOpen(true); };

  async function surprise() {
    if (!key) { setErr('paste a free Giphy API key first'); return; }
    localStorage.setItem('fb_giphy_key', key);
    setBusy(true); setErr('');
    try {
      const types = Object.keys(MEME_TERMS);
      const next = { ...memeUrls };
      for (const type of types) {
        const r = await fetch(`https://api.giphy.com/v1/gifs/random?api_key=${encodeURIComponent(key)}&tag=${encodeURIComponent(MEME_TERMS[type])}&rating=g`);
        const j = await r.json();
        const img = j?.data?.images?.fixed_height_small || j?.data?.images?.fixed_height;
        if (img) next[type] = img.webp || img.url;
      }
      setMemeUrls(next);
    } catch (e) { setErr('Giphy fetch failed — check the key'); }
    setBusy(false);
  }

  function applyPaste() {
    if (!pasteUrl) return;
    const next = {};
    for (const type of Object.keys(MEME_TERMS)) next[type] = pasteUrl;
    setMemeUrls(next);
  }

  return (
    <div className="skinpicker glass">
      <div className="sp-row">
        <span className="sp-label">skin</span>
        {['lights', 'emoji', 'meme'].map((s) => (
          <button key={s} className={`sp-btn ${skin === s ? 'on' : ''}`} onClick={() => pickSkin(s)}>
            {s === 'lights' ? '💡 lights' : s === 'emoji' ? '😀 emoji' : '🎬 memes'}
          </button>
        ))}
        {skin === 'meme' && <button className="sp-gear" onClick={() => setOpen((o) => !o)}>{open ? '▾' : '⚙'}</button>}
      </div>
      {skin === 'meme' && open && (
        <div className="sp-meme">
          <div className="sp-field">
            <input placeholder="free Giphy API key" value={key} onChange={(e) => setKey(e.target.value)} />
            <button className="sp-go" disabled={busy} onClick={surprise}>{busy ? '…' : '🎲 surprise'}</button>
          </div>
          <div className="sp-field">
            <input placeholder="…or paste any GIF URL" value={pasteUrl} onChange={(e) => setPasteUrl(e.target.value)} />
            <button className="sp-go" onClick={applyPaste}>apply</button>
          </div>
          {err && <div className="sp-err">{err}</div>}
          <div className="sp-note">get a key at developers.giphy.com · powered by GIPHY</div>
        </div>
      )}
    </div>
  );
}
