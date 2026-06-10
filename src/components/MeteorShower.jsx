// MeteorShower.jsx
// A brief meteor-shower curtain that plays while the theme swaps — diagonal
// streaks with bright heads and fading tails raining across the screen. The
// canvas is transparent (cleared each frame) so the theme change shows behind.
//
// Theme-aware colour: white meteors on the dark themes, a dark teal on the
// light theme, so they're always visible. The caller passes `dark` based on
// the theme being swapped TO.
//
// Pure canvas + requestAnimationFrame. Mounts on theme change, runs ~1.8s,
// then calls onDone to unmount. Skipped entirely under reduce-motion (the
// caller just swaps the theme instantly instead of mounting this).

import { useEffect, useRef } from 'react';

const DURATION = 1800;

function MeteorShower({ dark = true, onDone }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    // White on dark themes, deep TU Dublin teal on the light theme.
    const rgb = dark ? '255, 255, 255' : '0, 60, 82';

    // Fall down-left on a shallow diagonal (classic shower look).
    const angle = (Math.PI / 180) * 108; // ~18° past straight-down, toward the left
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);

    const COUNT = Math.round((w * h) / 14000); // density scales with screen
    const meteors = new Array(Math.max(20, COUNT)).fill(0).map(() => spawn(true));

    function spawn(initial) {
      // Start above / off the top edge, spread across an over-wide band so the
      // left-drift still fills the screen.
      const len = 70 + Math.random() * 120;
      return {
        x: Math.random() * (w * 1.5) - w * 0.25,
        y: initial ? Math.random() * h - h : -Math.random() * h * 0.5 - 20,
        len,
        speed: 9 + Math.random() * 11,
        alpha: 0.5 + Math.random() * 0.5,
      };
    }

    const start = performance.now();
    let raf = 0;
    let done = false;

    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      onDone();
    }

    function frame(now) {
      const t = Math.min(1, (now - start) / DURATION);
      // Envelope: quick fade in, long hold, fade out near the end.
      const env = t < 0.12 ? t / 0.12 : t > 0.82 ? Math.max(0, (1 - t) / 0.18) : 1;
      canvas.style.opacity = String(env);

      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';

      for (const m of meteors) {
        const tailX = m.x - dirX * m.len;
        const tailY = m.y - dirY * m.len;
        const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
        grad.addColorStop(0, `rgba(${rgb}, ${m.alpha})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        // Soft halo + bright core. Two cheap arcs instead of canvas shadowBlur
        // (shadowBlur re-rasterises every draw — a real frame-killer on mobile).
        ctx.fillStyle = `rgba(${rgb}, ${m.alpha * 0.16})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, m.alpha + 0.2)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1.8, 0, Math.PI * 2);
        ctx.fill();

        m.x += dirX * m.speed;
        m.y += dirY * m.speed;
        if (m.y - dirY * m.len > h + 40 || m.x + dirX * m.len < -60) {
          Object.assign(m, spawn(false));
        }
      }

      if (t >= 1) {
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    const safety = window.setTimeout(finish, DURATION + 400);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(safety);
    };
  }, [dark, onDone]);

  return <canvas ref={canvasRef} className="meteor-wipe" aria-hidden="true" />;
}

export default MeteorShower;
