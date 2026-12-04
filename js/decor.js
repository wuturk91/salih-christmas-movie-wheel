// Snowy pine treeline and the Christmas countdown.

export function buildTreeline(el) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const W = 1600, H = 220;

  const tree = (x, base, height, fill, snow) => {
    const w = height * 0.42;
    const tiers = 4;
    let d = "", caps = "";
    for (let i = 0; i < tiers; i++) {
      const top = base - height + (height * i) / (tiers + 0.6);
      const bottom = base - height * 0.12 - ((tiers - 1 - i) * height) / (tiers * 1.6);
      const half = (w / 2) * (0.45 + (0.55 * (i + 1)) / tiers);
      d += `M${x},${top} L${x + half},${bottom} L${x - half},${bottom} Z `;
      const ch = (bottom - top) * 0.32;
      caps += `M${x},${top} L${x + half * 0.42},${top + ch} L${x + half * 0.15},${top + ch * 0.8} L${x},${top + ch * 1.05} L${x - half * 0.2},${top + ch * 0.8} L${x - half * 0.42},${top + ch} Z `;
    }
    d += `M${x - w * 0.05},${base - height * 0.14} h${w * 0.1} v${height * 0.14} h${-w * 0.1} Z`;
    return `<path d="${d}" fill="${fill}"/><path d="${caps}" fill="${snow}"/>`;
  };

  const layer = (count, minH, maxH, base, fill, snow) => {
    let out = "";
    for (let i = 0; i < count; i++) {
      const x = (i / count) * W + rnd() * (W / count) - 20;
      out += tree(x, base + rnd() * 10, minH + rnd() * (maxH - minH), fill, snow);
    }
    return out;
  };

  el.innerHTML = `
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e8f3ff"/>
        <stop offset=".45" stop-color="#9fbde6"/>
        <stop offset="1" stop-color="#0b1a3e" stop-opacity="0"/>
      </linearGradient>
      <filter id="glow"><feGaussianBlur stdDeviation="6"/></filter>
    </defs>
    ${layer(30, 60, 110, 175, "#122a5e", "rgba(220,235,255,.55)")}
    ${layer(22, 90, 165, 195, "#071535", "rgba(235,245,255,.85)")}
    <path d="M0,190 C200,165 380,200 600,182 C820,165 1000,198 1220,180 C1400,166 1520,186 1600,178 L1600,${H} L0,${H} Z" fill="#cfe4ff" opacity=".35" filter="url(#glow)"/>
    <path d="M0,196 C220,176 400,206 620,190 C840,176 1020,204 1240,188 C1420,176 1530,192 1600,186 L1600,${H} L0,${H} Z" fill="url(#ground)"/>
  </svg>`;
}

export function startCountdown(root, caption) {
  const nums = Object.fromEntries([...root.querySelectorAll("[data-unit]")].map((n) => [n.dataset.unit, n]));
  const pad = (v) => String(v).padStart(2, "0");

  function update() {
    const now = new Date();
    const y = now.getFullYear();
    const xmas = new Date(y, 11, 25);
    const boxing = new Date(y, 11, 26);
    if (now >= xmas && now < boxing) {
      root.hidden = true;
      caption.textContent = "It's Christmas Day! 🎄";
      caption.classList.add("party");
      return;
    }
    const target = now >= boxing ? new Date(y + 1, 11, 25) : xmas;
    let s = Math.max(0, Math.floor((target - now) / 1000));
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    nums.d.textContent = pad(d);
    nums.h.textContent = pad(h);
    nums.m.textContent = pad(m);
    nums.s.textContent = pad(s);
    const eve = now.getMonth() === 11 && now.getDate() === 24;
    caption.textContent = eve ? "until Christmas Day. It's Christmas Eve!" : "until Christmas Day";
  }
  update();
  setInterval(update, 1000);
}
