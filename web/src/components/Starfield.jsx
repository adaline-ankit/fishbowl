import React, { useEffect, useRef } from 'react';

// Ambient drifting starfield + faint nebula, behind the graph. Pure canvas, cheap.
export default function Starfield() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let raf = 0, w = 0, h = 0, stars = [];
    const DPR = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * DPR; canvas.height = h * DPR;
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const count = Math.round((w * h) / 9000);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        z: 0.2 + Math.random() * 0.8, r: Math.random() * 1.3 + 0.2,
        tw: Math.random() * 6.28,
      }));
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      // faint nebula blobs
      const t = performance.now() / 1000;
      const blobs = [
        { x: w * 0.3, y: h * 0.4, c: 'rgba(60,90,200,0.06)', r: Math.max(w, h) * 0.4 },
        { x: w * 0.7, y: h * 0.65, c: 'rgba(150,70,200,0.05)', r: Math.max(w, h) * 0.35 },
      ];
      for (const b of blobs) {
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, b.c); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      // stars: slow drift + twinkle
      for (const s of stars) {
        s.x -= s.z * 0.12; if (s.x < -2) s.x = w + 2;
        const a = 0.35 + 0.35 * Math.sin(t * 1.5 + s.tw);
        ctx.globalAlpha = a * s.z;
        ctx.fillStyle = '#cfe0ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} className="starfield" />;
}
