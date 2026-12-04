// The spinning wheel: posters on frosty slices, a silver rim of twinkling bulbs.
import { isLite, onLite } from "./perf.js";

const TAU = Math.PI * 2;
const SLICE_COLOURS = [
  ["#0f2f6b", "#2d68c9"],
  ["#0a1f50", "#18418f"],
  ["#2a1f6e", "#5c48c9"],
];

export class Wheel {
  constructor(canvas, { onTick } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onTick = onTick;
    this.films = [];
    this.images = new Map();
    this.angle = 0;
    this.size = 0;
    this.face = null;
    this.spinning = false;
    this.highlightIndex = null;
    this.lastIndex = -1;
    this.idleDrift = true;
    this.weights = [];   // slice sizes as shown right now
    this.starts = [];    // angle where each slice begins (0 = top, clockwise)
    this.sizes = [];     // angle each slice covers
    this.morph = null;   // slices gliding to new sizes
    this.showCounts = false;

    new ResizeObserver(() => this.resize()).observe(canvas);
    onLite(() => this.resize());
    this.resize();
    let prev = performance.now();
    const loop = (now) => {
      if (this.morph) this.stepMorph(now);
      // A very slow idle rotation keeps the wheel alive between spins.
      if (!this.spinning && this.idleDrift && this.highlightIndex == null && this.films.length > 1) {
        this.angle += (now - prev) * 0.00004;
        this.checkTick();
      }
      prev = now;
      this.draw(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resize() {
    const css = this.canvas.clientWidth;
    if (!css) return;
    // Sharp on phones, but never a giant canvas: big TVs redraw it every frame.
    const dpr = isLite() ? 1.25 : Math.min(devicePixelRatio || 1, 2.5);
    const px = Math.round(Math.min(css * dpr, 1800));
    if (px === this.size) return;
    this.size = px;
    this.canvas.width = px;
    this.canvas.height = px;
    this.buildFace();
  }

  /**
   * films: [{ id, title, poster (url or null), weight?, count? }]
   * weight sets the slice size (default 1). With animate, the slices glide
   * to their new sizes when the same films are already on the wheel.
   */
  setFilms(films, { animate = false, showCounts = false } = {}) {
    const target = films.map((f) => Math.max(0.0001, f.weight ?? 1));
    const sameFilms = films.length === this.films.length && films.every((f, i) => f.id === this.films[i].id);
    this.showCounts = showCounts;
    if (animate && sameFilms && films.length > 1) {
      this.morph = { from: this.weights.slice(), to: target, t0: performance.now(), ms: 900 };
    } else {
      this.morph = null;
      this.weights = target;
    }
    this.films = films;
    this.layout();
    for (const f of films) {
      if (f.poster && !this.images.has(f.poster)) {
        const im = new Image();
        im.decoding = "async";
        im.onload = () => this.scheduleBuild();
        im.src = f.poster;
        this.images.set(f.poster, im);
      }
    }
    this.highlightIndex = null;
    this.lastIndex = this.currentIndex();
    this.buildFace();
  }

  scheduleBuild() {
    if (this._pending) return;
    this._pending = requestAnimationFrame(() => {
      this._pending = null;
      this.buildFace();
    });
  }

  layout() {
    const total = this.weights.reduce((s, w) => s + w, 0) || 1;
    let acc = 0;
    this.starts = [];
    this.sizes = [];
    for (const w of this.weights) {
      const a = (w / total) * TAU;
      this.starts.push(acc);
      this.sizes.push(a);
      acc += a;
    }
  }

  stepMorph(now) {
    const m = this.morph;
    const x = Math.min(1, (now - m.t0) / m.ms);
    const p = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    this.weights = m.to.map((w, i) => (m.from[i] ?? w) + (w - (m.from[i] ?? w)) * p);
    if (x >= 1) { this.weights = m.to.slice(); this.morph = null; }
    this.layout();
    this.buildFace();
    this.checkTick();
  }

  currentIndex() {
    const n = this.films.length;
    if (!n) return -1;
    const off = (((-this.angle) % TAU) + TAU) % TAU;
    for (let i = n - 1; i >= 0; i--) if (off >= this.starts[i]) return i;
    return 0;
  }

  checkTick() {
    const idx = this.currentIndex();
    if (idx !== this.lastIndex) {
      this.lastIndex = idx;
      this.onTick?.(idx, this.spinning);
    }
  }

  highlight(index) { this.highlightIndex = index; }

  /** Spin so `index` lands under the pointer. Resolves when it stops. */
  spin(index, duration = 12000) {
    if (this.morph) { this.weights = this.morph.to.slice(); this.morph = null; this.layout(); this.buildFace(); }
    const within = 0.18 + Math.random() * 0.64; // never land right on a line
    const desired = (((TAU - (this.starts[index] + within * this.sizes[index])) % TAU) + TAU) % TAU;
    const base = ((this.angle % TAU) + TAU) % TAU;
    const delta = (((desired - base) % TAU) + TAU) % TAU;
    const turns = 7 + Math.floor(Math.random() * 3);
    const start = this.angle;
    const total = delta + turns * TAU;
    this.spinning = true;
    this.highlightIndex = null;

    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const x = Math.min(1, (now - t0) / duration);
        const p = 1 - Math.pow(1 - x, 3);
        this.angle = start + total * p;
        this.checkTick();
        if (x < 1) requestAnimationFrame(step);
        else {
          this.spinning = false;
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  buildFace() {
    const S = this.size;
    if (!S) return;
    if (!this.face || this.face.width !== S) {
      this.face = document.createElement("canvas");
      this.face.width = this.face.height = S;
    }
    const g = this.face.getContext("2d");
    g.clearRect(0, 0, S, S);
    const R = (S / 2) * 0.9;
    g.save();
    g.translate(S / 2, S / 2);
    const n = this.films.length;

    if (!n) {
      const grad = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
      grad.addColorStop(0, "#1d3f82");
      grad.addColorStop(1, "#0a1838");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, R, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(220,236,255,.85)";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 ${R * 0.085}px Nunito, sans-serif`;
      g.fillText("Suggest a film", 0, -R * 0.42);
      g.fillText("to fill the wheel!", 0, R * 0.42);
      g.restore();
      return;
    }

    for (let i = 0; i < n; i++) {
      const s = -Math.PI / 2 + this.starts[i];
      const a = this.sizes[i];
      let c = i % 2;
      if (n % 2 === 1 && n > 1 && i === n - 1) c = 2;
      const [c0, c1] = SLICE_COLOURS[c];
      const grad = g.createRadialGradient(0, 0, R * 0.12, 0, 0, R);
      grad.addColorStop(0, c0);
      grad.addColorStop(1, c1);
      g.beginPath();
      if (n === 1) g.arc(0, 0, R, 0, TAU);
      else { g.moveTo(0, 0); g.arc(0, 0, R, s, s + a); g.closePath(); }
      g.fillStyle = grad;
      g.fill();
      this.drawSliceContent(g, this.films[i], s + a / 2, a, R, n);
    }

    if (n > 1) {
      g.strokeStyle = "rgba(225,240,255,.6)";
      g.lineWidth = Math.max(1, S * 0.003);
      for (let i = 0; i < n; i++) {
        const s = -Math.PI / 2 + this.starts[i];
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(s) * R, Math.sin(s) * R);
        g.stroke();
      }
    }

    // Frosty inner ring and soft edge shading
    const shade = g.createRadialGradient(0, 0, R * 0.6, 0, 0, R);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,8,30,.35)");
    g.fillStyle = shade;
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(220,238,255,.5)";
    g.lineWidth = S * 0.006;
    g.beginPath();
    g.arc(0, 0, R * 0.24, 0, TAU);
    g.stroke();

    // Weighted mode: a little gold bauble on each slice showing how many people picked it.
    if (this.showCounts && n > 1) {
      for (let i = 0; i < n; i++) {
        const count = this.films[i].count || 1;
        const a = this.sizes[i];
        const rr = R * 0.33;
        const br = Math.min(R * 0.05, rr * Math.sin(a / 2) * 0.75);
        if (br < R * 0.022) continue;
        const mid = -Math.PI / 2 + this.starts[i] + a / 2;
        const x = Math.cos(mid) * rr;
        const y = Math.sin(mid) * rr;
        const bg = g.createRadialGradient(x - br * 0.35, y - br * 0.35, br * 0.1, x, y, br);
        bg.addColorStop(0, "#fff6dc");
        bg.addColorStop(0.45, "#ffd98a");
        bg.addColorStop(1, "#c9922e");
        g.shadowColor = "rgba(0,0,0,.45)";
        g.shadowBlur = br * 0.6;
        g.fillStyle = bg;
        g.beginPath();
        g.arc(x, y, br, 0, TAU);
        g.fill();
        g.shadowColor = "transparent";
        g.fillStyle = "#3a2600";
        g.font = `900 ${br * 1.15}px Nunito, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(String(count), x, y + br * 0.06);
      }
    }

    g.restore();
  }

  drawSliceContent(g, film, mid, a, R, n) {
    const im = film.poster && this.images.get(film.poster);
    const ready = im && im.complete && im.naturalWidth > 0;
    const outer = R * 0.95;

    // Largest 2:3 poster that fits inside the wedge near the rim.
    let w = R * (n <= 2 ? 0.42 : 0.34);
    if (n > 1) {
      for (let k = 0; k < 80; k++) {
        const rin = outer - 1.5 * w;
        const chord = rin > 0 ? 2 * rin * Math.sin(Math.min(a / 2, Math.PI / 2)) : 0;
        if (w <= chord * 0.88) break;
        w *= 0.95;
      }
    }
    const h = w * 1.5;

    g.save();
    if (n > 1) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, R, mid - a / 2, mid + a / 2);
      g.closePath();
      g.clip();
    }
    g.rotate(mid);

    if (ready && w > R * 0.055) {
      const rc = n === 1 ? 0 : outer - h / 2;
      g.translate(rc, 0);
      g.rotate(n === 1 ? -mid : Math.PI / 2);
      const r = w * 0.08;
      g.shadowColor = "rgba(0,0,0,.55)";
      g.shadowBlur = R * 0.03;
      roundRect(g, -w / 2, -h / 2, w, h, r);
      g.fillStyle = "#0b1a3e";
      g.fill();
      g.shadowColor = "transparent";
      g.save();
      roundRect(g, -w / 2, -h / 2, w, h, r);
      g.clip();
      g.drawImage(im, -w / 2, -h / 2, w, h);
      g.restore();
      roundRect(g, -w / 2, -h / 2, w, h, r);
      g.strokeStyle = "rgba(255,255,255,.75)";
      g.lineWidth = Math.max(1, R * 0.006);
      g.stroke();
    } else {
      // Title text along the radius
      const size = Math.max(R * 0.032, Math.min(R * 0.075, R * a * 0.3));
      g.font = `800 ${size}px Nunito, sans-serif`;
      g.fillStyle = "#f2f8ff";
      g.shadowColor = "rgba(0,0,0,.5)";
      g.shadowBlur = 4;
      g.textBaseline = "middle";
      if (n === 1) {
        g.rotate(-mid);
        g.textAlign = "center";
        g.fillText(fit(g, film.title, R * 1.4), 0, -R * 0.55);
      } else {
        g.textAlign = "right";
        g.fillText(fit(g, film.title, R * (this.showCounts ? 0.5 : 0.62)), R * 0.9, 0);
      }
    }
    g.restore();
  }

  draw(now) {
    const S = this.size;
    const g = this.ctx;
    if (!S || !this.face) return;
    const c = S / 2;
    const R = c * 0.9;
    g.clearRect(0, 0, S, S);

    g.save();
    g.translate(c, c);
    g.rotate(this.angle);
    g.drawImage(this.face, -c, -c);
    const n = this.films.length;
    if (this.highlightIndex != null && n > 1) {
      const a = this.sizes[this.highlightIndex];
      const s = -Math.PI / 2 + this.starts[this.highlightIndex];
      const pulse = 0.5 + 0.5 * Math.sin(now / 220);
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, R, s, s + a);
      g.closePath();
      g.fillStyle = `rgba(255,225,150,${0.12 + pulse * 0.16})`;
      g.fill();
      g.strokeStyle = `rgba(255,217,138,${0.7 + pulse * 0.3})`;
      g.lineWidth = S * 0.008;
      g.stroke();
    }
    g.restore();

    // Silver rim
    g.save();
    g.translate(c, c);
    const ringW = c * 0.075;
    const rg = g.createLinearGradient(-c, -c, c, c);
    rg.addColorStop(0, "#ffffff");
    rg.addColorStop(0.35, "#9fb8dd");
    rg.addColorStop(0.6, "#eef5ff");
    rg.addColorStop(1, "#7f9ccc");
    g.lineWidth = ringW;
    g.strokeStyle = rg;
    g.beginPath();
    g.arc(0, 0, R + ringW / 2 - 1, 0, TAU);
    g.stroke();

    // Twinkling bulbs: chase while spinning, gentle shimmer when idle
    const count = S / (devicePixelRatio || 1) < 400 ? 18 : 26;
    const br = ringW * 0.26;
    const chase = Math.floor(now / 85);
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * TAU - Math.PI / 2;
      const x = Math.cos(ang) * (R + ringW / 2);
      const y = Math.sin(ang) * (R + ringW / 2);
      const on = this.spinning
        ? ((k + chase) % 3 === 0 ? 1 : 0.25)
        : 0.45 + 0.55 * Math.max(0, Math.sin(now / 520 + k * 1.9));
      const col = k % 3 === 0 ? "255,226,160" : k % 3 === 1 ? "190,228,255" : "255,255,255";
      const glow = g.createRadialGradient(x, y, 0, x, y, br * 3.2);
      glow.addColorStop(0, `rgba(${col},${0.55 * on})`);
      glow.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = glow;
      g.beginPath();
      g.arc(x, y, br * 3.2, 0, TAU);
      g.fill();
      g.fillStyle = `rgba(${col},${0.35 + 0.65 * on})`;
      g.beginPath();
      g.arc(x, y, br, 0, TAU);
      g.fill();
    }
    g.restore();
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fit(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}
