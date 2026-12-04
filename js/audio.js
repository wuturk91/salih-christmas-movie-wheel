// All sound is synthesised live with the Web Audio API: a music-box
// "Jingle Bells" (a public domain tune), sleigh bells, a drum roll and a
// fanfare. No audio files, nothing to license.

//
// TVs: live synthesis is too much for many TV browsers (they go silent), so
// in lite mode the spin soundtrack is recorded ahead of time into a normal
// audio file and played with an <audio> element, which every TV handles.

let ctx = null, master = null, reverbIn = null, noiseBuf = null, lastTick = 0;

// Master volume, reverb and noise for one audio context (live or recording).
function buildGraph() {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.gain.value = 0.85;
  master.connect(comp);

  const conv = ctx.createConvolver();
  conv.buffer = impulse(2.6, 2.4);
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  conv.connect(wet);
  wet.connect(master);
  reverbIn = conv;

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    buildGraph();
  }
  if (ctx.state === "suspended" && ctx.resume) ctx.resume();
  return ctx;
}

function impulse(seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(note) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(note);
  const midi = 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function bus(volume = 1, reverb = true) {
  const g = ctx.createGain();
  g.gain.value = volume;
  g.connect(master);
  if (reverb) g.connect(reverbIn);
  return g;
}

// Music box / celesta: a few sine partials with a quick attack and long ring.
function bell(dest, f, t, dur = 1.3, vol = 0.16) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  for (const [mult, amp] of [[1, 1], [2, 0.32], [3, 0.1], [4.16, 0.07]]) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f * mult;
    const og = ctx.createGain();
    og.gain.value = amp;
    o.connect(og);
    og.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

function bass(dest, f, t, dur, vol = 0.13) {
  const o = ctx.createOscillator();
  o.type = "triangle";
  o.frequency.value = f;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noiseHit(dest, t, { type = "highpass", f = 7000, q = 0.7, vol = 0.05, decay = 0.12 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.value = f;
  filt.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(filt); filt.connect(g); g.connect(dest);
  src.start(t, Math.random() * 1.5, decay + 0.05);
}

function sleigh(dest, t, vol = 0.045) {
  // A shake is a few quick jingles.
  for (let i = 0; i < 3; i++) noiseHit(dest, t + i * 0.018, { f: 6500 + Math.random() * 2500, vol: vol * (1 - i * 0.25), decay: 0.09 });
}

// Jingle Bells chorus, in G. [note, beats]
const JINGLE = [
  ["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["D5", 1], ["G4", 1.5], ["A4", 0.5], ["B4", 4],
  ["C5", 1], ["C5", 1], ["C5", 1.5], ["C5", 0.5], ["C5", 1], ["B4", 1], ["B4", 1], ["B4", 0.5], ["B4", 0.5],
  ["B4", 1], ["A4", 1], ["A4", 1], ["B4", 1], ["A4", 2], ["D5", 2],
  ["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["D5", 1], ["G4", 1.5], ["A4", 0.5], ["B4", 4],
  ["C5", 1], ["C5", 1], ["C5", 1.5], ["C5", 0.5], ["C5", 1], ["B4", 1], ["B4", 1], ["B4", 0.5], ["B4", 0.5],
  ["D5", 1], ["D5", 1], ["C5", 1], ["A4", 1], ["G4", 4],
];
const BARS = ["G2", "G2", "G2", "G2", "C3", "G2", "A2", "D3", "G2", "G2", "G2", "G2", "C3", "G2", "D3", "G2"];
const SONG_BEATS = 64;

function scheduleSong(dest, start, end, bpm = 168) {
  const beat = 60 / bpm;
  const songLen = SONG_BEATS * beat;
  for (let loop = 0; start + loop * songLen < end; loop++) {
    const t0 = start + loop * songLen;
    let b = 0;
    for (const [note, len] of JINGLE) {
      const t = t0 + b * beat;
      if (t >= end) break;
      bell(dest, freq(note) * 2, t, 1.1, 0.15);
      b += len;
    }
    for (let bar = 0; bar < BARS.length; bar++) {
      const root = freq(BARS[bar]);
      for (let k = 0; k < 4; k++) {
        const t = t0 + (bar * 4 + k) * beat;
        if (t >= end) break;
        if (k === 0) { bass(dest, root, t, beat * 1.8); bell(dest, root * 4, t, 1.6, 0.05); }
        if (k === 2) bass(dest, root * 1.5, t, beat * 1.8, 0.1);
        sleigh(dest, t, k % 2 ? 0.05 : 0.032);
        sleigh(dest, t + beat / 2, 0.022);
      }
    }
  }
}

function drumRoll(start, end) {
  const out = bus(1, true);
  const dur = end - start;
  for (let t = start; t < end; t += 0.04 + Math.random() * 0.006) {
    const x = (t - start) / dur;
    const vol = 0.035 + Math.pow(x, 1.6) * 0.32;
    noiseHit(out, t, { type: "bandpass", f: 1800 + x * 900, q: 0.8, vol, decay: 0.06 });
    noiseHit(out, t, { type: "lowpass", f: 400, q: 0.5, vol: vol * 0.7, decay: 0.05 });
  }
}

function fanfare(t) {
  const out = bus(1, true);
  // Crash cymbal
  noiseHit(out, t, { type: "highpass", f: 4200, vol: 0.32, decay: 2.4 });
  // Kick
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.35);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + 0.6);
  // Sparkly arpeggio, then a big ringing chord
  ["G5", "B5", "D6", "G6"].forEach((n, i) => bell(out, freq(n), t + 0.06 + i * 0.09, 1.4, 0.16));
  ["G4", "B4", "D5", "G5", "B5", "D6"].forEach((n) => bell(out, freq(n), t + 0.48, 3.2, 0.09));
  for (let i = 0; i < 10; i++) sleigh(out, t + 0.45 + i * 0.11, 0.05 * (1 - i / 12));
}

// The whole spin soundtrack, starting at time t0 on the current context.
function scheduleSpin(t0, total, rollSeconds) {
  const musicEnd = t0 + total - rollSeconds;
  const music = bus(0.9, true);
  scheduleSong(music, t0, musicEnd + 0.2);
  music.gain.setValueAtTime(0.9, Math.max(t0, musicEnd - 0.6));
  music.gain.linearRampToValueAtTime(0.0001, musicEnd + 0.15);
  drumRoll(musicEnd - 0.1, t0 + total);
  fanfare(t0 + total);
  return music;
}

// ---------- Recorded soundtrack (TVs) ----------
let recorded = null;   // { total, el } once ready
let recording = null;  // in progress

/** Record the spin soundtrack in the background so a TV can play it as a file. */
export function prepareSpin(total, rollSeconds = 3.6) {
  if (recorded?.total === total || recording) return;
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) return;
  const rate = 44100;
  const off = new OAC(2, Math.ceil((total + 3.5) * rate), rate);

  // Point the synth at the recorder just long enough to schedule every note.
  const live = { ctx, master, reverbIn, noiseBuf };
  try {
    ctx = off;
    buildGraph();
    scheduleSpin(0.05, total, rollSeconds);
  } finally {
    ({ ctx, master, reverbIn, noiseBuf } = live);
  }

  recording = new Promise((resolve, reject) => {
    off.oncomplete = (e) => resolve(e.renderedBuffer);
    const p = off.startRendering();
    if (p && p.then) p.then(resolve, reject);
  })
    .then((buf) => {
      const el = new Audio();
      el.preload = "auto";
      el.src = URL.createObjectURL(toWav(buf));
      el.load();
      recorded = { total, el };
    })
    .catch((e) => console.warn("Couldn't record the spin music", e))
    .finally(() => { recording = null; });
}

// 16-bit stereo WAV file from an AudioBuffer.
function toWav(buf) {
  const ch = Math.min(2, buf.numberOfChannels);
  const n = buf.length;
  const view = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); view.setUint32(4, 36 + n * ch * 2, true); str(8, "WAVE");
  str(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, ch, true);
  view.setUint32(24, buf.sampleRate, true); view.setUint32(28, buf.sampleRate * ch * 2, true);
  view.setUint16(32, ch * 2, true); view.setUint16(34, 16, true);
  str(36, "data"); view.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([view], { type: "audio/wav" });
}

/** Call from a tap/click so phones allow sound. */
export function unlock() { ensure(); }

/**
 * Music for the whole spin: Jingle Bells, then a drum roll for the last
 * `rollSeconds`, then the fanfare exactly at `total` seconds.
 * Uses the recorded file when one is ready (TVs), otherwise plays live.
 */
export function startSpin(total, rollSeconds = 3.6) {
  if (recorded?.total === total) {
    const el = recorded.el;
    try { el.currentTime = 0; } catch {}
    const p = el.play();
    if (p && p.catch) p.catch((e) => { console.warn("Recorded music blocked, playing live", e); playLive(total, rollSeconds); });
    return;
  }
  playLive(total, rollSeconds);
}

function playLive(total, rollSeconds) {
  if (!ensure()) return;
  const music = scheduleSpin(ctx.currentTime + 0.05, total, rollSeconds);
  setTimeout(() => music.disconnect(), (total + 2) * 1000);
}

/** Tiny click as each slice passes the pointer. */
export function tick() {
  if (!ctx || recorded) return; // the recording already has everything it needs
  const t = ctx.currentTime;
  if (t - lastTick < 0.035) return;
  lastTick = t;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(2600, t);
  o.frequency.exponentialRampToValueAtTime(1200, t + 0.03);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + 0.05);
}

/** Happy little chime when someone adds a film. */
export function chime() {
  if (!ensure()) return;
  const t = ctx.currentTime + 0.02;
  const out = bus(1, true);
  ["D6", "G6", "B6"].forEach((n, i) => bell(out, freq(n), t + i * 0.08, 1.2, 0.1));
  sleigh(out, t, 0.04);
}
