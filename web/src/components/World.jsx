import React, { useEffect, useRef, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { agentColor, fileColor, toolGlyph, emojiFor, SESSION_COLOR, DIR_COLOR, SUCCESS_COLOR, BG } from '../lib/palette.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The living world. Skins: lights (glow) / emoji (canvas) / meme (DOM-overlay GIFs).
// onRenderFramePost plays transient bursts + floating event labels, and syncs the GIF overlay.
export default function World({ graphData, effectsRef, onHover, onSelect, onCollapse, skin = 'lights', memeUrls = {}, frozen = false, selectedId = null }) {
  const fgRef = useRef(null);
  const wrapRef = useRef(null);
  const overlayRef = useRef(null);
  const imgEls = useRef(new Map());
  const particles = useRef([]);
  const rings = useRef([]);
  const floats = useRef([]);
  const shake = useRef({ amp: 0 });
  const fit = useRef({ count: -1, at: 0 });
  const clickRef = useRef({ id: null, t: 0, timer: null });
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  // read via refs so the cached onRenderFramePost/nodeCanvasObject closures never go stale
  const skinRef = useRef(skin); skinRef.current = skin;
  const memeUrlsRef = useRef(memeUrls); memeUrlsRef.current = memeUrls;
  const selectedIdRef = useRef(selectedId); selectedIdRef.current = selectedId;
  const memeKey = (n) => (n.kind === 'session' ? 'session' : n.kind === 'file' ? 'file' : n.agentType);
  const memeUrlFor = (n) => memeUrlsRef.current[memeKey(n)] || null;

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.d3Force('charge')?.strength(-170);
    fg.d3Force('link')?.distance((l) => (l.kind === 'touch' ? 44 : 64));
  }, []);

  // container shake decay
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const s = shake.current;
      if (wrapRef.current) {
        if (s.amp > 0.2) { wrapRef.current.style.transform = `translate(${(Math.random() - 0.5) * s.amp}px, ${(Math.random() - 0.5) * s.amp}px)`; s.amp *= 0.86; }
        else wrapRef.current.style.transform = 'translate(0,0)';
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // auto-frame (calm), clamp zoom so big nodes never crop.
  // IMPORTANT: stop yanking the view once the user is interacting — a constantly re-framing graph
  // makes nodes impossible to click. We only re-fit on meaningful growth, at most every 4.5s, and
  // never within 9s of a hover/click (so you can actually click around and inspect things).
  const lastInteract = useRef(0);
  useEffect(() => {
    const id = setInterval(() => {
      const fg = fgRef.current; if (!fg) return;
      const n = graphData.nodes.length, now = performance.now();
      const sinceInteract = now - lastInteract.current;
      const growth = fit.current.count < 0 ? Infinity : n - fit.current.count;
      const bigGrowth = fit.current.count < 0 || growth >= Math.max(6, fit.current.count * 0.35);
      if (!frozen && n > 0 && bigGrowth && now - fit.current.at > 4500 && sinceInteract > 9000) {
        try { fg.zoomToFit(900, 150); setTimeout(() => { try { if (fg.zoom() > 2.6) fg.zoom(2.6, 500); } catch {} }, 960); } catch {}
        fit.current = { count: n, at: now };
      }
    }, 900);
    return () => clearInterval(id);
  }, [graphData, frozen]);

  const baseRadius = (n) => (
    n.kind === 'session' ? 9
      : n.kind === 'prompt' ? 6.5
      : n.kind === 'agent' ? 5.5 + (n.heat || 0) * 7
      : n.kind === 'dir' ? 4.6 + Math.min(4, Math.log2((n.hiddenCount || 0) + 1))
      : 3.6);
  const colorOf = (n) => (
    n.kind === 'session' ? SESSION_COLOR
      : n.kind === 'prompt' ? '#B388FF'
      : n.kind === 'dir' ? DIR_COLOR
      : n.kind === 'file' ? fileColor(n.path)
      : agentColor(n.agentType));

  const drawNode = (node, ctx, scale) => {
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
    const t = performance.now();
    if (node.__phase === undefined) node.__phase = Math.random() * 6.28;
    const active = t < (node.pulseUntil || 0);
    const breathe = 1 + 0.08 * Math.sin(t / 620 + node.__phase);
    const pulse = active ? 1 + 0.36 * Math.sin(t / 110) : 1;
    let r = Math.max(1, baseRadius(node) * breathe * pulse);
    const color = colorOf(node);
    let alpha = 1;
    if (node.dead) { alpha = 0.3; r = baseRadius(node) * 0.8; }
    if (node.kind === 'file') alpha = Math.max(0.5, 1 - (t - (node.lastActive || t)) / 3000);

    // informative overlays (all skins)
    if (node.kind === 'agent' && (node.effort === 'high' || node.effort === 'max')) {
      ctx.save(); ctx.globalAlpha = node.effort === 'max' ? 0.22 : 0.14;
      const ag = ctx.createRadialGradient(node.x, node.y, r, node.x, node.y, r * 3.2);
      ag.addColorStop(0, color); ag.addColorStop(1, color + '00');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(node.x, node.y, r * 3.2, 0, 6.2832); ctx.fill(); ctx.restore();
    }
    if (node.awaiting) {
      ctx.save(); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t / 200); ctx.strokeStyle = '#FFD36E'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(node.x, node.y, r + 7, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    if (active && node.kind === 'agent') {
      ctx.save(); ctx.globalAlpha = 0.8; ctx.strokeStyle = color; ctx.lineWidth = 1.4;
      const a0 = (t / 320) % 6.2832;
      ctx.beginPath(); ctx.arc(node.x, node.y, r + 4, a0, a0 + 1.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(node.x, node.y, r + 4, a0 + 3.14, a0 + 3.14 + 1.6); ctx.stroke(); ctx.restore();
    }

    // node body by skin
    const hasMeme = skinRef.current === 'meme' && memeUrlFor(node);
    if (skinRef.current === 'emoji') {
      // glowing backing disc so the node is always visible even if the emoji glyph fails
      ctx.save();
      ctx.globalAlpha = alpha * 0.9; ctx.shadowColor = color; ctx.shadowBlur = active ? 20 : 9;
      ctx.fillStyle = color + '2e';
      ctx.beginPath(); ctx.arc(node.x, node.y, r * 1.35, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = alpha; ctx.shadowBlur = 0;
      const fs = Math.max(11, r * 2.8);
      ctx.font = `${fs}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(emojiFor(node), node.x, node.y);
      ctx.restore();
    } else if (hasMeme) {
      // ring only; the DOM overlay draws the GIF
      ctx.save(); ctx.globalAlpha = alpha * 0.9; ctx.strokeStyle = color; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(node.x, node.y, r + 1.5, 0, 6.2832); ctx.stroke(); ctx.restore();
    } else {
      ctx.save(); ctx.globalAlpha = alpha; ctx.shadowColor = color; ctx.shadowBlur = active ? 24 : 9; ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, 6.2832); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = Math.min(1, alpha + 0.2); ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(node.x, node.y, Math.max(0.6, r * 0.26), 0, 6.2832); ctx.fill(); ctx.restore();
    }

    // collapsed-cluster badge — how many children are hidden under this node
    if (node.hiddenCount > 0) {
      ctx.save();
      const txt = `+${node.hiddenCount}`;
      ctx.font = '4.5px ui-monospace, monospace';
      const bw = ctx.measureText(txt).width + 4;
      const bx = node.x + r * 0.7, by = node.y - r - 1;
      ctx.globalAlpha = 0.96; ctx.fillStyle = '#FFD36E';
      roundRect(ctx, bx, by - 3.4, bw, 6.8, 3.4); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#0a0b12'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx + bw / 2, by + 0.2);
      ctx.restore();
    }

    if (node.kind === 'agent' && node.lastTool && t - (node.lastToolAt || 0) < 1000) {
      ctx.save(); ctx.globalAlpha = 0.95 - (t - node.lastToolAt) / 1000; ctx.font = '6px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText(toolGlyph(node.lastTool), node.x, node.y - r - 4); ctx.restore();
    }
    // labels: sessions & agents always readable; files/prompts only when zoomed in, recently
    // active, or selected — so idle constellations don't drown in overlapping text. Each label
    // gets a dark pill behind it so it stays legible over links and neighbouring labels.
    const isSel = node.id === selectedIdRef.current;
    const emphasize = isSel || t - (node.lastActive || 0) < 1800;
    const showLabel = (node.kind === 'session' || node.kind === 'agent' || node.kind === 'dir')
      ? scale > 0.35
      : (scale > 0.85 || emphasize);
    if (showLabel && node.label) {
      const full = node.label.length > 22 ? node.label.slice(0, 21) + '…' : node.label;
      const fs = node.kind === 'session' ? 6 : 5;
      const ly = node.y + r + 7;
      ctx.save();
      ctx.font = `${fs}px ui-monospace, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const tw = ctx.measureText(full).width;
      ctx.globalAlpha = Math.min(0.82, alpha + 0.2);
      ctx.fillStyle = isSel ? 'rgba(143,233,255,0.16)' : 'rgba(8,10,18,0.62)';
      roundRect(ctx, node.x - tw / 2 - 3, ly - fs, tw + 6, fs + 4, 3); ctx.fill();
      ctx.globalAlpha = Math.min(1, alpha + 0.25);
      ctx.fillStyle = isSel ? '#ffffff' : '#dfe7ff';
      ctx.fillText(full, node.x, ly);
      if (node.kind === 'agent' && node.tokensTotal > 800 && scale > 0.9) {
        ctx.globalAlpha = 0.7; ctx.font = '4px ui-monospace, monospace'; ctx.fillStyle = '#FFD36E';
        ctx.fillText(node.tokensTotal >= 1000 ? `${(node.tokensTotal / 1000).toFixed(1)}k tok` : `${node.tokensTotal} tok`, node.x, ly + 6);
      }
      ctx.restore();
    }
  };

  const syncOverlay = () => {
    const fg = fgRef.current, ov = overlayRef.current;
    if (!fg || !ov) return;
    const seen = new Set();
    if (skinRef.current === 'meme') {
      for (const node of graphData.nodes) {
        const url = memeUrlFor(node);
        if (!url || !Number.isFinite(node.x)) continue;
        seen.add(node.id);
        let el = imgEls.current.get(node.id);
        if (!el || el.dataset.url !== url) {
          if (el) el.remove();
          el = document.createElement('img'); el.src = url; el.dataset.url = url; el.className = 'meme-node';
          ov.appendChild(el); imgEls.current.set(node.id, el);
        }
        const sc = fg.graph2ScreenCoords(node.x, node.y);
        const z = fg.zoom();
        const px = Math.max(18, baseRadius(node) * 2 * z);
        el.style.width = el.style.height = `${px}px`;
        el.style.transform = `translate3d(${sc.x}px, ${sc.y}px, 0) translate(-50%, -50%)`;
        el.style.opacity = node.dead ? '0.35' : '1';
      }
    }
    for (const [id, el] of imgEls.current) if (!seen.has(id)) { el.remove(); imgEls.current.delete(id); }
  };

  const drawEffects = (ctx) => {
    const now = performance.now();
    const byId = graphData.__byId;
    const pend = effectsRef?.current;
    if (pend && pend.length) {
      for (const fx of pend.splice(0, pend.length)) {
        if (fx.type === 'shake') { shake.current.amp = Math.max(shake.current.amp, 6 + fx.mag * 8); continue; }
        const node = byId?.get(fx.nodeId);
        if (!node || !Number.isFinite(node.x)) continue;
        const x = node.x, y = node.y;
        if (fx.type === 'bloom') rings.current.push({ x, y, r: 3, max: 24 + fx.mag * 20, born: now, dur: 650, color: node.kind === 'file' ? fileColor(node.path) : '#8fe9ff' });
        else if (fx.type === 'shockwave') { rings.current.push({ x, y, r: 4, max: 120, born: now, dur: 1100, color: '#FFD36E' }); rings.current.push({ x, y, r: 4, max: 90, born: now + 90, dur: 1100, color: '#8fe9ff' }); }
        else if (fx.type === 'gate') rings.current.push({ x, y, r: 3, max: 22, born: now, dur: 500, color: '#FFD36E' });
        else if (fx.type === 'ripple') rings.current.push({ x, y, r: 2, max: 16, born: now, dur: 420, color: '#8fe9ff' });
        else if (fx.type === 'float') floats.current.push({ x, y, text: fx.text, color: fx.color || '#8fe9ff', born: now });
        else if (fx.type === 'confetti') for (let i = 0; i < 44; i++) { const a = Math.random() * 6.2832, sp = 0.6 + Math.random() * 2.5; particles.current.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.3, life: 1, g: 0.045, color: [SUCCESS_COLOR, SESSION_COLOR, '#8fe9ff'][i % 3], size: 1.6 + Math.random() * 2 }); }
        else if (fx.type === 'ember') for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7, sp = 0.4 + Math.random() * 1.5; particles.current.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, g: -0.008, color: ['#ff5a5a', '#ff9d3c', '#ffd36e'][i % 3], size: 1 + Math.random() * 1.8 }); }
      }
    }
    ctx.save();
    for (let i = rings.current.length - 1; i >= 0; i--) {
      const rr = rings.current[i]; const age = (now - rr.born) / (rr.dur || 650);
      if (age >= 1) { rings.current.splice(i, 1); continue; } if (age < 0) continue;
      ctx.globalAlpha = (1 - age) * 0.8; ctx.strokeStyle = rr.color; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(rr.x, rr.y, rr.r + (rr.max - rr.r) * age, 0, 6.2832); ctx.stroke();
    }
    for (let i = particles.current.length - 1; i >= 0; i--) {
      const p = particles.current[i]; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life -= 0.02;
      if (p.life <= 0) { particles.current.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    for (let i = floats.current.length - 1; i >= 0; i--) {
      const f = floats.current[i]; const age = (now - f.born) / 1100;
      if (age >= 1) { floats.current.splice(i, 1); continue; }
      ctx.globalAlpha = (1 - age) * 0.9; ctx.fillStyle = f.color; ctx.font = '5px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y - 8 - age * 16);
    }
    ctx.restore();
    syncOverlay();
  };

  const handleHover = (node) => { if (node) lastInteract.current = performance.now(); if (!onHover) return; if (!node || !fgRef.current) return onHover(null); const sc = fgRef.current.graph2ScreenCoords(node.x, node.y); onHover({ node, x: sc.x, y: sc.y }); };

  return (
    <div ref={wrapRef} className="world">
      <ForceGraph2D
        ref={fgRef}
        graphData={graphData}
        width={size.w}
        height={size.h}
        backgroundColor="rgba(0,0,0,0)"
        cooldownTime={4000}
        d3VelocityDecay={0.3}
        nodeRelSize={5}
        nodeCanvasObjectMode={() => 'after'}
        nodeCanvasObject={drawNode}
        nodeColor={() => 'rgba(0,0,0,0)'}
        nodePointerAreaPaint={(node, color, ctx) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(node.x, node.y, baseRadius(node) + 7, 0, 6.2832); ctx.fill(); }}
        onNodeHover={handleHover}
        onNodeClick={(node) => {
          lastInteract.current = performance.now();
          const now = performance.now();
          const c = clickRef.current;
          if (c.id === node.id && now - c.t < 300) {
            // second click → collapse/expand this cluster; cancel the pending inspect
            if (c.timer) clearTimeout(c.timer);
            clickRef.current = { id: null, t: 0, timer: null };
            onCollapse && onCollapse(node);
          } else {
            // first click → inspect, but wait briefly in case a double-click follows
            if (c.timer) clearTimeout(c.timer);
            const timer = setTimeout(() => {
              clickRef.current = { id: null, t: 0, timer: null };
              onSelect && onSelect(node);
            }, 230);
            clickRef.current = { id: node.id, t: now, timer };
          }
        }}
        linkCurvature={0.12}
        linkCanvasObjectMode={() => 'after'}
        linkCanvasObject={(l, ctx) => {
          // live verb on the edge Claude is working ("editing", "running"…) — mirrors the CC status line
          if (!l.verb || performance.now() >= (l.activeUntil || 0)) return;
          const s = l.source, t = l.target;
          if (!s || !t || !Number.isFinite(s.x) || !Number.isFinite(t.x)) return;
          const mx = (s.x + t.x) / 2, my = (s.y + t.y) / 2;
          ctx.save();
          ctx.font = '4px ui-monospace, monospace';
          const tw = ctx.measureText(l.verb).width;
          ctx.globalAlpha = 0.92; ctx.fillStyle = 'rgba(6,9,18,0.82)';
          roundRect(ctx, mx - tw / 2 - 2.5, my - 3.2, tw + 5, 6.4, 3.2); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = '#8fe9ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(l.verb, mx, my + 0.2);
          ctx.restore();
        }}
        linkColor={(l) => (performance.now() < (l.activeUntil || 0) ? '#8fe9ff' : '#252d47')}
        linkWidth={(l) => (performance.now() < (l.activeUntil || 0) ? 1.7 : 0.6)}
        linkDirectionalParticles={(l) => (performance.now() < (l.activeUntil || 0) ? 3 : 0)}
        linkDirectionalParticleWidth={2}
        linkDirectionalParticleSpeed={0.012}
        onRenderFramePost={drawEffects}
      />
      <div ref={overlayRef} className="meme-overlay" />
    </div>
  );
}
