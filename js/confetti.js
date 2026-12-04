// Confetti, stars and snowflakes for the big reveal.
const COLOURS = ["#ffffff", "#cfe8ff", "#7cc4ff", "#ffd98a", "#ff9fd0", "#b9a6ff", "#7ef0c8", "#ffe9b0"];

export function createConfetti(canvas) {
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, parts = [], running = false, rainUntil = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener("resize", resize);
  resize();

  const rand = (a, b) => a + Math.random() * (b - a);

  function add(x, y, angle, spread, speed, count) {
    for (let i = 0; i < count; i++) {
      const a = angle + rand(-spread, spread);
      const v = speed * rand(0.55, 1.15);
      parts.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: rand(6, 12),
        colour: COLOURS[(Math.random() * COLOURS.length) | 0],
        shape: Math.random() < 0.62 ? "paper" : Math.random() < 0.5 ? "star" : "flake",
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.25, 0.25),
        flip: rand(0, Math.PI * 2),
        vflip: rand(0.08, 0.2),
        drag: rand(0.975, 0.99),
      });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  function star(s) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.42 : s;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  function flake(s) {
    ctx.lineWidth = Math.max(1.5, s * 0.18);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(-Math.cos(a) * s, -Math.sin(a) * s);
      ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
    }
    ctx.stroke();
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(40, now - last) / 16.67;
    last = now;
    if (now < rainUntil) {
      for (let i = 0; i < 3; i++) add(rand(0, w), -20, Math.PI / 2, 0.4, rand(2, 5), 1);
    }
    ctx.clearRect(0, 0, w, h);
    parts = parts.filter((p) => p.y < h + 40 && p.x > -60 && p.x < w + 60);
    for (const p of parts) {
      p.vx *= Math.pow(p.drag, dt);
      p.vy = p.vy * Math.pow(p.drag, dt) + 0.22 * dt;
      p.x += p.vx * dt + Math.sin(p.flip) * 0.6;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.flip += p.vflip * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = ctx.strokeStyle = p.colour;
      if (p.shape === "paper") {
        ctx.scale(1, Math.cos(p.flip));
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.shape === "star") {
        star(p.size * 0.6);
      } else {
        flake(p.size * 0.6);
      }
      ctx.restore();
    }
    if (parts.length || now < rainUntil) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, w, h); }
  }

  return {
    /** Party cannons from both bottom corners, plus a pop at (x, y). */
    celebrate(x = w / 2, y = h / 2) {
      const n = w < 600 ? 70 : 120;
      add(0, h, -Math.PI / 3, 0.35, 26, n);
      add(w, h, (-2 * Math.PI) / 3, 0.35, 26, n);
      add(x, y, -Math.PI / 2, Math.PI, 14, n);
    },
    /** Confetti drifting down from the top for a while. */
    rain(ms = 3000) {
      rainUntil = performance.now() + ms;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
    },
    /** A small sparkle burst, e.g. after adding a film. */
    sparkle(x, y) { add(x, y, -Math.PI / 2, Math.PI, 9, 36); },
  };
}
