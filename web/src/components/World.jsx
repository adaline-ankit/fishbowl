import React, { useEffect, useRef, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { agentColor, SESSION_COLOR, FILE_COLOR, SUCCESS_COLOR, BG } from '../lib/palette.js';

// The living world. Custom canvas draw = glow / breathing / pulse; onRenderFramePost plays
// transient particle bursts (confetti on success, embers on failure, bloom rings on spawn).
export default function World({ graphData, effectsRef }) {
  const fgRef = useRef(null);
  const wrapRef = useRef(null);
  const particles = useRef([]);
  const rings = useRef([]);
  const shake = useRef({ amp: 0 });
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.d3Force('charge')?.strength(-160);
    fg.d3Force('link')?.distance((l) => (l.kind === 'touch' ? 46 : 66));
  }, []);

  // container shake decay (CSS transform on wrapper)
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const s = shake.current;
      if (wrapRef.current) {
        if (s.amp > 0.2) {
          wrapRef.current.style.transform = `translate(${(Math.random() - 0.5) * s.amp}px, ${(Math.random() - 0.5) * s.amp}px)`;
          s.amp *= 0.86;
        } else {
          wrapRef.current.style.transform = 'translate(0,0)';
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const baseRadius = (n) => (n.kind === 'session' ? 10 : n.kind === 'agent' ? 6 + (n.heat || 0) * 11 : 4);
  const nodeColor = (n) =>
    n.kind === 'session' ? SESSION_COLOR : n.kind === 'file' ? FILE_COLOR : agentColor(n.agentType);

  const drawNode = (node, ctx) => {
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
    const t = performance.now();
    if (node.__phase === undefined) node.__phase = Math.random() * 6.28;
    const active = t < (node.pulseUntil || 0);
    const breathe = 1 + 0.08 * Math.sin(t / 620 + node.__phase);
    const pulse = active ? 1 + 0.38 * Math.sin(t / 110) : 1;
    let r = Math.max(1, baseRadius(node) * breathe * pulse);
    const color = nodeColor(node);

    let alpha = 1;
    if (node.dead) { alpha = 0.3; r = baseRadius(node) * 0.8; }
    if (node.kind === 'file') alpha = Math.max(0.3, 1 - (t - (node.lastActive || t)) / 2400);

    // glow (shadow) + solid core — core drawn even if glow is a no-op
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = color;
    ctx.shadowBlur = active ? 24 : 9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, 6.2832);
    ctx.fill();
    // inner hot dot for extra glow punch
    ctx.shadowBlur = 0;
    ctx.globalAlpha = Math.min(1, alpha + 0.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(node.x, node.y, Math.max(0.6, r * 0.28), 0, 6.2832);
    ctx.fill();
    ctx.restore();

    // label
    const fresh = node.kind !== 'file' || t - (node.lastActive || 0) < 1500;
    if (fresh && node.label) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha + 0.15);
      ctx.font = `${node.kind === 'session' ? 6 : 5}px ui-monospace, monospace`;
      ctx.fillStyle = '#dfe7ff';
      ctx.textAlign = 'center';
      ctx.fillText(node.label, node.x, node.y + r + 7);
      ctx.restore();
    }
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
        if (fx.type === 'bloom') {
          rings.current.push({ x, y, r: 3, max: 24 + fx.mag * 20, born: now, color: node.kind === 'file' ? FILE_COLOR : '#8fe9ff' });
        } else if (fx.type === 'confetti') {
          for (let i = 0; i < 42; i++) {
            const a = Math.random() * 6.2832, sp = 0.6 + Math.random() * 2.4;
            particles.current.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.3, life: 1, g: 0.045, color: [SUCCESS_COLOR, SESSION_COLOR, '#8fe9ff'][i % 3], size: 1.6 + Math.random() * 2 });
          }
        } else if (fx.type === 'ember') {
          for (let i = 0; i < 24; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7, sp = 0.4 + Math.random() * 1.5;
            particles.current.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, g: -0.008, color: ['#ff5a5a', '#ff9d3c', '#ffd36e'][i % 3], size: 1 + Math.random() * 1.8 });
          }
        }
      }
    }
    ctx.save();
    for (let i = rings.current.length - 1; i >= 0; i--) {
      const rr = rings.current[i];
      const age = (now - rr.born) / 650;
      if (age >= 1) { rings.current.splice(i, 1); continue; }
      ctx.globalAlpha = (1 - age) * 0.8;
      ctx.strokeStyle = rr.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rr.x, rr.y, rr.r + (rr.max - rr.r) * age, 0, 6.2832);
      ctx.stroke();
    }
    for (let i = particles.current.length - 1; i >= 0; i--) {
      const p = particles.current[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life -= 0.02;
      if (p.life <= 0) { particles.current.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.restore();
  };

  return (
    <div ref={wrapRef} className="world">
      <ForceGraph2D
        ref={fgRef}
        graphData={graphData}
        width={size.w}
        height={size.h}
        backgroundColor={BG}
        cooldownTime={15000}
        d3VelocityDecay={0.3}
        nodeRelSize={5}
        nodeCanvasObjectMode={() => 'after'}
        nodeCanvasObject={drawNode}
        nodeColor={() => 'rgba(0,0,0,0)'}
        linkColor={(l) => (performance.now() < (l.activeUntil || 0) ? '#8fe9ff' : '#28304d')}
        linkWidth={(l) => (performance.now() < (l.activeUntil || 0) ? 1.6 : 0.6)}
        linkDirectionalParticles={(l) => (performance.now() < (l.activeUntil || 0) ? 3 : 0)}
        linkDirectionalParticleWidth={2}
        linkDirectionalParticleSpeed={0.012}
        onRenderFramePost={drawEffects}
      />
    </div>
  );
}
