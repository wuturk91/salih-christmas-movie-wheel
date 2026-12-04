// Gentle falling snow on a full-screen canvas.
import { isLite, onLite } from "./perf.js";

export function startSnow(canvas) {
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0, h = 0, flakes = [];
  let gust = 0;

  const make = (anywhere) => {
    const z = Math.random(); // depth: 0 far, 1 near
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -10 - Math.random() * 40,
      r: 0.6 + z * z * 3.2,
      z,
      vy: 0.35 + z * 1.15,
      phase: Math.random() * Math.PI * 2,
      sway: 0.4 + Math.random() * 0.9,
      o: 0.3 + z * 0.65,
    };
  };

  function resize() {
    // Lite (TVs): draw at 1x, with a few less flakes. Looks the same from the sofa.
    const dpr = isLite() ? 1 : Math.min(devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.round(Math.min(240, (w * h) / 7500) * (reduce ? 0.25 : isLite() ? 0.6 : 1));
    while (flakes.length < target) flakes.push(make(true));
    flakes.length = target;
  }

  let t = 0, last = performance.now();
  function frame(now) {
    // Move by real time passed, so snow falls at the same speed on slow screens
    // (the cap only stops a jump after the tab was hidden).
    const dt = Math.min(120, now - last) / 16.67;
    last = now;
    t += 0.01 * dt;
    gust *= 0.985;
    const wind = Math.sin(t * 0.35) * 0.45 + gust;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#fff";
    for (const f of flakes) {
      f.y += f.vy * dt * (1 + Math.abs(gust) * 0.3);
      f.x += (Math.sin(t * 2 * f.sway + f.phase) * 0.45 + wind) * (0.3 + f.z) * dt;
      if (f.y > h + 10) Object.assign(f, make(false));
      if (f.x > w + 10) f.x = -10;
      else if (f.x < -10) f.x = w + 10;
      ctx.globalAlpha = f.o;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  addEventListener("resize", resize);
  onLite(resize);
  resize();
  requestAnimationFrame(frame);

  return {
    /** A swirl of wind, e.g. when the wheel spins. */
    gust(strength = 3) { gust = strength * (Math.random() < 0.5 ? -1 : 1); },
  };
}
