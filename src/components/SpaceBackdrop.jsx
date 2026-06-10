// SpaceBackdrop.jsx
// App-wide ambient space layer: a fixed, pointer-transparent canvas starfield
// (twinkle + depth parallax + occasional shooting stars) plus a soft nebula
// glow, sitting behind every view. Mounted once in App.jsx, outside the
// per-view switch, so each screen gets it automatically.
//
// Theme-aware: every color is read from the active theme's CSS tokens at mount
// and re-read whenever `theme` changes — never hard-coded. The whole layer is
// skipped on `tudublin-light`: white stars are invisible/noisy on the cream
// background and the nebula's screen blend needs a dark bg.

import { useEffect, useRef } from 'react';

// Parse a computed CSS color (#rgb, #rrggbb, or rgb()/rgba()) into "r,g,b".
function toRgbTriplet(value, fallback) {
  const v = (value || '').trim();
  if (v.startsWith('#')) {
    const hex = v.slice(1);
    const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
    const n = parseInt(full.slice(0, 6), 16);
    if (!Number.isNaN(n)) {
      return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
    }
  }
  const m = v.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (m) return `${m[1]},${m[2]},${m[3]}`;
  return fallback;
}

// Mix an "r,g,b" triplet toward white. Star tints want pastel versions of the
// theme accents (the saturated tokens read as colored noise at 1px).
function lighten(triplet, amount) {
  return triplet
    .split(',')
    .map(part => Math.round(Number(part) + (255 - Number(part)) * amount))
    .join(',');
}

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  const text = toRgbTriplet(styles.getPropertyValue('--text'), '231,233,234');
  const teal = toRgbTriplet(styles.getPropertyValue('--teal'), '17,167,189');
  const orange = toRgbTriplet(styles.getPropertyValue('--orange'), '255,91,15');
  return {
    star: text,
    starTeal: lighten(teal, 0.45),
    starOrange: lighten(orange, 0.45),
    meteorHead: lighten(text, 0.5),
    meteorTail: teal,
  };
}

export default function SpaceBackdrop({ theme }) {
  const canvasRef = useRef(null);
  const isLightTheme = theme === 'tudublin-light';

  useEffect(() => {
    if (isLightTheme) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Lighter sky on small screens to keep canvas work cheap on phones.
    const density = window.matchMedia('(max-width: 480px)').matches ? 110 : 150;
    const palette = readPalette();

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let stars = [];
    let meteors = [];
    let px = 0; // pointer parallax target (-0.5..0.5)
    let py = 0;
    let cx = 0; // lerped current offset
    let cy = 0;
    let nextMeteor = performance.now() + 2500 + Math.random() * 4000;

    function seed() {
      stars = Array.from({ length: density }, () => {
        const roll = Math.random();
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          z: 0.25 + Math.random() * 0.75,
          r: (0.35 + Math.random() * 1.25) * dpr,
          tw: Math.random() * Math.PI * 2,
          ts: 0.4 + Math.random() * 1.6,
          col:
            roll < 0.1
              ? palette.starTeal
              : roll < 0.16
                ? palette.starOrange
                : palette.star,
        };
      });
    }

    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.width = window.innerWidth * dpr;
      h = canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      seed();
      if (reduceMotion) drawStatic();
    }

    // Reduced motion: one static sky, no loop, no meteors.
    function drawStatic() {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.col},${(0.6 * s.z).toFixed(3)})`;
        ctx.fill();
      }
    }

    function spawnMeteor() {
      const fromLeft = Math.random() < 0.5;
      meteors.push({
        x: fromLeft ? Math.random() * w * 0.4 : w * 0.5 + Math.random() * w * 0.5,
        y: Math.random() * h * 0.35,
        vx: (fromLeft ? 1 : -1) * (6 + Math.random() * 5) * dpr,
        vy: (4 + Math.random() * 3) * dpr,
        life: 1,
      });
    }

    function frame(now) {
      ctx.clearRect(0, 0, w, h);
      cx += (px - cx) * 0.04;
      cy += (py - cy) * 0.04;
      const sy = (window.scrollY || 0) * dpr;
      const t = now / 1000;

      for (const s of stars) {
        s.x += 0.012 * s.z * dpr;
        if (s.x > w + 4) s.x = -4;
        const a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(s.tw + t * s.ts));
        const dx = cx * 36 * s.z * dpr;
        const dy = cy * 24 * s.z * dpr - sy * 0.12 * s.z;
        let yy = (s.y + dy) % h;
        if (yy < 0) yy += h;
        let xx = (s.x + dx) % w;
        if (xx < 0) xx += w;
        ctx.beginPath();
        ctx.arc(xx, yy, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.col},${(a * s.z).toFixed(3)})`;
        ctx.fill();
      }

      if (now > nextMeteor) {
        spawnMeteor();
        nextMeteor = now + 3500 + Math.random() * 5500;
      }
      meteors = meteors.filter(m => m.life > 0);
      for (const m of meteors) {
        const tail = 9;
        const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * tail, m.y - m.vy * tail);
        grad.addColorStop(0, `rgba(${palette.meteorHead},${(0.85 * m.life).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${palette.meteorTail},0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6 * dpr;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * tail, m.y - m.vy * tail);
        ctx.stroke();
        m.x += m.vx;
        m.y += m.vy;
        m.life -= 0.016;
      }

      raf = requestAnimationFrame(frame);
    }

    function onPointer(e) {
      px = e.clientX / window.innerWidth - 0.5;
      py = e.clientY / window.innerHeight - 0.5;
    }

    // PWA battery: stop the rAF loop entirely while the tab/app is hidden.
    function onVisibility() {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        raf = requestAnimationFrame(frame);
      }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    if (!reduceMotion) {
      window.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('visibilitychange', onVisibility);
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isLightTheme, theme]);

  if (isLightTheme) return null;

  return (
    <div className="space-backdrop" aria-hidden="true">
      <canvas ref={canvasRef} className="starfield-canvas" />
      <div className="nebula-layer">
        <div className="neb neb-1" />
        <div className="neb neb-2" />
        <div className="neb neb-3" />
      </div>
    </div>
  );
}
