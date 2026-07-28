import React, { useState } from 'react';
import { MEME_TERMS } from '../lib/palette.js';

// Pick how nodes look: lights (default), emoji, or memes/GIFs.
// Memes: search Giphy (free key) and click a GIF to apply, auto-pick per type, or paste any URL.
const TARGETS = ['all', 'session', 'file', 'main', 'explorer', 'reviewer', 'tester', 'refactorer', 'security'];
const ALL_KEYS = Object.keys(MEME_TERMS);

export default function SkinPicker({ skin, setSkin, memeUrls, setMemeUrls }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(() => localStorage.getItem('fb_giphy_key') || '');
  const [q, setQ] = useState('');
  const [target, setTarget] = useState('all');
  const [results, setResults] = useState([]);
  const [pasteUrl, setPasteUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pickSkin = (s) => { setSkin(s); if (s === 'meme') setOpen(true); };
  const saveKey = (k) => { setKey(k); localStorage.setItem('fb_giphy_key', k); };

  async function search() {
    if (!key) { setErr('paste a free Giphy API key first'); return; }
    setBusy(true); setErr('');
    try {
      const r = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(key)}&q=${encodeURIComponent(q || 'meme')}&limit=15&rating=g&bundle=fixed_height`);
      const j = await r.json();
      setResults((j?.data || []).map((g) => ({
        id: g.id,
        thumb: g.images.fixed_height_small?.webp || g.images.fixed_height_small?.url,
        url: g.images.fixed_height_small?.webp || g.images.fixed_height?.webp || g.images.fixed_height?.url,
      })).filter((x) => x.url));
      if (!j?.data?.length) setErr('no results (or bad key)');
    } catch { setErr('Giphy fetch failed — check the key'); }
    setBusy(false);
  }

  function assign(url) {
    const keys = target === 'all' ? ALL_KEYS : [target];
    const next = { ...memeUrls };
    for (const k of keys) next[k] = url;
    setMemeUrls(next);
  }

  async function surprise() {
    if (!key) { setErr('paste a free Giphy API key first'); return; }
    setBusy(true); setErr('');
    try {
      const next = { ...memeUrls };
      for (const type of ALL_KEYS) {
        const r = await fetch(`https://api.giphy.com/v1/gifs/random?api_key=${encodeURIComponent(key)}&tag=${encodeURIComponent(MEME_TERMS[type])}&rating=g`);
        const j = await r.json();
        const img = j?.data?.images?.fixed_height_small || j?.data?.images?.fixed_height;
        if (img) next[type] = img.webp || img.url;
      }
      setMemeUrls(next);
    } catch { setErr('Giphy fetch failed'); }
    setBusy(false);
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
            <input placeholder="free Giphy API key" value={key} onChange={(e) => saveKey(e.target.value)} />
            <button className="sp-go" disabled={busy} onClick={surprise}>{busy ? '…' : '🎲'}</button>
          </div>
          <div className="sp-field">
            <input placeholder="search GIFs…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} />
            <select className="sp-target" value={target} onChange={(e) => setTarget(e.target.value)}>
              {TARGETS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <button className="sp-go" disabled={busy} onClick={search}>{busy ? '…' : 'go'}</button>
          </div>
          {results.length > 0 && (
            <div className="sp-grid">
              {results.map((g) => (
                <img key={g.id} src={g.thumb} alt="" onClick={() => assign(g.url)} title={`apply to ${target}`} />
              ))}
            </div>
          )}
          <div className="sp-field">
            <input placeholder="…or paste any GIF URL" value={pasteUrl} onChange={(e) => setPasteUrl(e.target.value)} />
            <button className="sp-go" onClick={() => pasteUrl && assign(pasteUrl)}>apply</button>
          </div>
          {err && <div className="sp-err">{err}</div>}
          <div className="sp-note">click a GIF → applies to “{target}” · powered by GIPHY</div>
        </div>
      )}
    </div>
  );
}
