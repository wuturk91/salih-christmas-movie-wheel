import { createStore } from "./data.js";
import { createMovieSource, img } from "./tmdb.js";
import { Wheel } from "./wheel.js";
import { startSnow } from "./snow.js";
import { createConfetti } from "./confetti.js";
import { buildTreeline, startCountdown } from "./decor.js";
import * as sound from "./audio.js";

const cfg = window.WHEEL_CONFIG || {};
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SPIN_MS = 12000;

const state = {
  films: [],
  wheelFilms: [],
  admin: false,
  spinning: false,
  overlayFilmId: null,
  wheelDirty: false,
  picked: null,
  results: [],
  active: -1,
  confirmId: null,
};

// Two pages share this script: the home page (suggest + list) and wheel.html.
const IS_WHEEL_PAGE = !!$("#wheel");
const IS_HOME = !!$("#suggest-form");

// ---------- Decoration (runs straight away) ----------
const snow = startSnow($("#snow"));
const confetti = createConfetti($("#confetti"));
if ($("#treeline")) buildTreeline($("#treeline"));
if ($("#countdown")) startCountdown($("#countdown"), $("#cd-caption"));

const wheel = IS_WHEEL_PAGE && new Wheel($("#wheel"), {
  onTick: (_idx, spinning) => {
    updateTicker();
    if (spinning) {
      sound.tick();
      const p = $("#pointer");
      p.classList.remove("flick");
      void p.offsetWidth;
      p.classList.add("flick");
    }
  },
});

const movies = createMovieSource(cfg);
let store;

init();

async function init() {
  try {
    store = await createStore(cfg);
  } catch (e) {
    console.error(e);
    toast("Couldn't connect to the wheel database. Try refreshing.", "error");
    return;
  }

  const notes = [];
  if (store.demo) notes.push("films are saved on this device only");
  if (movies.demo) notes.push("search uses a small made-up list");
  if (notes.length && $("#demo-banner")) {
    const b = $("#demo-banner");
    b.textContent = `Preview mode: ${notes.join(" and ")}. Add your keys to js/config.js to go live.`;
    b.hidden = false;
  }
  if (store.demo) $("#login-hint").textContent = "Preview mode: any email and password will do.";

  store.onAuth((isAdmin) => {
    state.admin = isAdmin;
    document.body.classList.toggle("is-admin", isAdmin);
    $("#admin-btn").textContent = isAdmin ? "Sign out" : "Wheelmaster sign in";
    updateSpinUI();
    renderGrids();
  });
  store.onChange(refresh);
  await refresh();
}

async function refresh() {
  try {
    state.films = await store.list();
  } catch (e) {
    console.error(e);
    toast("Couldn't load the films. Check your connection.", "error");
    return;
  }
  renderGrids();
  if (!wheel) return;
  if (state.spinning || state.overlayFilmId != null) state.wheelDirty = true;
  else syncWheel();
}

const onWheel = () => state.films.filter((f) => !f.watchedAt);
const watched = () => state.films.filter((f) => f.watchedAt).sort((a, b) => b.watchedAt.localeCompare(a.watchedAt));

function syncWheel() {
  state.wheelDirty = false;
  state.wheelFilms = onWheel();
  wheel.setFilms(state.wheelFilms.map((f) => ({ id: f.id, title: f.title, poster: img(f.details.poster, "w342") })));
  updateTicker();
  updateSpinUI();
}

function updateTicker() {
  const t = $("#ticker");
  const n = state.wheelFilms.length;
  if (!n) { t.textContent = "The wheel is empty… for now"; return; }
  const f = state.wheelFilms[wheel.currentIndex()];
  t.textContent = f ? f.title : " ";
}

function updateSpinUI() {
  if (!wheel) return;
  const n = state.wheelFilms.length;
  const btn = $("#spin-btn");
  const hub = $("#hub");
  const can = state.admin && !state.spinning && n > 0;
  btn.disabled = !can;
  hub.disabled = !can;
  btn.textContent = state.spinning ? "Spinning…" : "Spin the wheel";
  $("#spin-note").textContent = !state.admin
    ? "Only the Wheelmaster can spin the wheel ✨"
    : n === 0
      ? "Add some films first!"
      : `${n} film${n === 1 ? "" : "s"} on the wheel. Good luck!`;
}

// ---------- Rendering ----------
function posterHtml(film, size = "w342") {
  const src = img(film.details?.poster ?? film.poster, size);
  const hue = film.details?.hue ?? hashHue(film.title);
  if (src) return `<img src="${src}" alt="" loading="lazy">`;
  return `<div class="poster-fallback" style="background:linear-gradient(160deg,hsl(${hue} 60% 38%),hsl(${(hue + 40) % 360} 55% 18%))">${esc(film.title)}</div>`;
}

function hashHue(s = "") {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return 200 + (h % 90);
}

const fmtRuntime = (m) => (m ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : "");

function chipsHtml(names, label = "Suggested by") {
  if (!names?.length) return "";
  return `<div class="chips"><span class="chips-label">${label}</span>${names.map((n) => `<span class="chip">${esc(n)}</span>`).join("")}</div>`;
}

function renderGrids() {
  if (!IS_HOME) return;
  const list = onWheel().slice().reverse();
  $("#count").textContent = list.length;
  $("#cta-count").textContent = list.length === 1 ? "1 film is" : `${list.length} films are`;
  $("#grid").innerHTML = list.length
    ? list.map((f, i) => filmCard(f, i)).join("")
    : `<p class="empty">No films yet. Be the first to suggest one! 🎬</p>`;

  const w = watched();
  $("#watched-section").hidden = !w.length;
  $("#watched-grid").innerHTML = w.map((f, i) => watchedCard(f, i)).join("");
}

function filmCard(f, i) {
  const d = f.details || {};
  const meta = [d.year, fmtRuntime(d.runtime)].filter(Boolean).join(" · ");
  const confirm = state.confirmId === f.id
    ? `<div class="confirm-box"><span>Remove “${esc(f.title)}”?</span><div class="row"><button class="yes" data-remove-yes="${f.id}">Remove</button><button data-remove-no>Keep</button></div></div>`
    : "";
  return `
    <article class="film-card" style="animation-delay:${Math.min(i, 12) * 40}ms">
      <button class="admin-x" data-remove="${f.id}" aria-label="Remove ${esc(f.title)}">×</button>
      ${confirm}
      <button class="film-open" data-open="${f.id}" aria-label="More about ${esc(f.title)}">
        <div class="poster">${posterHtml(f)}</div>
        <div class="film-body">
          <div class="film-title">${esc(f.title)}</div>
          <div class="film-meta">${esc(meta)}</div>
          ${chipsHtml(f.suggesters)}
        </div>
      </button>
    </article>`;
}

function watchedCard(f, i) {
  const date = new Date(f.watchedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `
    <article class="film-card" style="animation-delay:${Math.min(i, 12) * 40}ms">
      <button class="film-open" data-open="${f.id}" aria-label="More about ${esc(f.title)}">
        <div class="poster">${posterHtml(f, "w185")}</div>
        <div class="film-body">
          <div class="film-title">${esc(f.title)}</div>
          <div class="film-meta">Watched ${esc(date)}</div>
        </div>
      </button>
      <div class="film-body" style="padding-top:0"><button class="link-btn putback" data-unwatch="${f.id}">Put back on the wheel</button></div>
    </article>`;
}

// Grid clicks (open, remove, put back)
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-open],[data-remove],[data-remove-yes],[data-remove-no],[data-unwatch]");
  if (!t) return;
  if (t.dataset.open) {
    const f = state.films.find((x) => x.id === Number(t.dataset.open) || String(x.id) === t.dataset.open);
    if (f) openFilm(f, { winner: false });
  } else if (t.dataset.remove) {
    state.confirmId = Number(t.dataset.remove);
    renderGrids();
  } else if (t.hasAttribute("data-remove-no")) {
    state.confirmId = null;
    renderGrids();
  } else if (t.dataset.removeYes) {
    const id = Number(t.dataset.removeYes);
    state.confirmId = null;
    await guarded(() => store.remove(id), "Removed from the wheel");
    refresh();
  } else if (t.dataset.unwatch) {
    await guarded(() => store.unwatch(Number(t.dataset.unwatch)), "Back on the wheel!");
    refresh();
  }
});

async function guarded(fn, okMsg) {
  try {
    await fn();
    if (okMsg) toast(okMsg);
    return true;
  } catch (e) {
    console.error(e);
    toast("That didn't work. Are you still signed in?", "error");
    return false;
  }
}

// ---------- Suggest form (home page) ----------
if (IS_HOME) setupSuggest();

function setupSuggest() {
const nameInput = $("#name");
const searchInput = $("#search");
const resultsEl = $("#results");
const submitBtn = $("#submit-btn");
nameInput.value = localStorage.getItem("wheel-name") || "";
nameInput.addEventListener("input", () => localStorage.setItem("wheel-name", nameInput.value.trim()));

let searchTimer, searchAbort, searchSeq = 0;
searchInput.addEventListener("input", () => {
  if (state.picked && searchInput.value !== state.picked.title) setPicked(null);
  clearTimeout(searchTimer);
  const q = searchInput.value.trim();
  if (q.length < 2) { closeResults(); return; }
  searchTimer = setTimeout(() => runSearch(q), 260);
});
searchInput.addEventListener("keydown", (e) => {
  if (resultsEl.hidden || !state.results.length) return;
  if (e.key === "ArrowDown") { e.preventDefault(); setActive(Math.min(state.active + 1, state.results.length - 1)); }
  else if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(state.active - 1, 0)); }
  else if (e.key === "Enter") { if (state.active >= 0) { e.preventDefault(); choose(state.results[state.active]); } }
  else if (e.key === "Escape") { closeResults(); }
});
searchInput.addEventListener("focus", () => { if (state.results.length && !state.picked) openResults(); });
document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".combo")) closeResults(); });

async function runSearch(q) {
  searchAbort?.abort();
  searchAbort = new AbortController();
  const seq = ++searchSeq;
  $("#combo-spinner").hidden = false;
  try {
    const res = await movies.search(q, searchAbort.signal);
    if (seq !== searchSeq) return;
    state.results = res;
    state.active = res.length ? 0 : -1;
    renderResults();
  } catch (e) {
    if (e.name === "AbortError") return;
    console.error(e);
    state.results = [];
    resultsEl.innerHTML = `<li class="r-empty">Search isn't working right now. Try again in a moment.</li>`;
    openResults();
  } finally {
    if (seq === searchSeq) $("#combo-spinner").hidden = true;
  }
}

function renderResults() {
  if (!state.results.length) {
    resultsEl.innerHTML = `<li class="r-empty">No films found. Try another spelling?</li>`;
    openResults();
    return;
  }
  resultsEl.innerHTML = state.results.map((r, i) => {
    const existing = state.films.find((f) => f.tmdbId === r.tmdbId);
    const tag = existing
      ? existing.watchedAt
        ? `<span class="r-tag watched">Already watched</span>`
        : `<span class="r-tag">On the wheel · ${esc(existing.suggesters.join(", "))}</span>`
      : "";
    const thumb = r.poster ? `<img src="${img(r.poster, "w92")}" alt="">` : "";
    return `<li role="option" id="opt-${i}" data-i="${i}" aria-selected="${i === state.active}">
      <div class="thumb">${thumb}</div>
      <div><div class="r-title">${esc(r.title)}</div><div class="r-meta">${esc(r.year || "Year unknown")}</div>${tag}</div>
    </li>`;
  }).join("");
  openResults();
}

resultsEl.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the input
resultsEl.addEventListener("click", (e) => {
  const li = e.target.closest("li[data-i]");
  if (li) choose(state.results[Number(li.dataset.i)]);
});

function setActive(i) {
  state.active = i;
  resultsEl.querySelectorAll("li[data-i]").forEach((li) => li.setAttribute("aria-selected", String(Number(li.dataset.i) === i)));
  const el = $(`#opt-${i}`);
  el?.scrollIntoView({ block: "nearest" });
  searchInput.setAttribute("aria-activedescendant", el ? el.id : "");
}
function openResults() { resultsEl.hidden = false; searchInput.setAttribute("aria-expanded", "true"); }
function closeResults() { resultsEl.hidden = true; searchInput.setAttribute("aria-expanded", "false"); }

function choose(r) {
  if (!r) return;
  searchInput.value = r.title;
  closeResults();
  setPicked(r);
}

function setPicked(r) {
  state.picked = r;
  const box = $("#picked");
  submitBtn.disabled = !r;
  if (!r) { box.hidden = true; box.innerHTML = ""; return; }
  const existing = state.films.find((f) => f.tmdbId === r.tmdbId);
  const thumb = r.poster ? `<img src="${img(r.poster, "w185")}" alt="">` : posterHtml({ title: r.title, details: {} });
  box.innerHTML = `
    <div class="thumb" style="position:relative">${thumb}</div>
    <div>
      <div class="p-title">${esc(r.title)}</div>
      <div class="p-meta">${esc(r.year || "")}${existing && !existing.watchedAt ? " · already on the wheel" : ""}</div>
      <p class="p-over">${esc(r.overview || "")}</p>
    </div>
    <button type="button" class="p-clear" aria-label="Clear choice">×</button>`;
  box.hidden = false;
  box.querySelector(".p-clear").onclick = () => { setPicked(null); searchInput.value = ""; searchInput.focus(); };
  submitBtn.querySelector("span").textContent = existing && !existing.watchedAt ? "Add my name to it" : "Add to the wheel";
}

$("#suggest-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  if (!name) { toast("Pop your name in first so we know who to thank (or blame)!"); nameInput.focus(); return; }
  const r = state.picked;
  if (!r) { searchInput.focus(); return; }

  sound.unlock();
  submitBtn.disabled = true;
  const label = submitBtn.querySelector("span");
  label.textContent = "Wrapping it up…";
  try {
    let details;
    try { details = await movies.details(r.tmdbId); }
    catch { details = { tmdbId: r.tmdbId, title: r.title, year: r.year, poster: r.poster, overview: r.overview }; }
    const status = await store.suggest(details, name);
    const title = `“${r.title}”`;
    const msg = {
      added: `${title} is on the wheel! 🎄`,
      joined: `${title} was already on the wheel, so we've added your name to it ✨`,
      already: `You've already suggested ${title}. Great taste!`,
      watched: `We've already watched ${title} this Christmas!`,
    }[status] || "Done!";
    toast(msg);
    if (status === "added" || status === "joined") {
      sound.chime();
      const rect = submitBtn.getBoundingClientRect();
      confetti.sparkle(rect.left + rect.width / 2, rect.top);
    }
    setPicked(null);
    label.textContent = "Add to the wheel";
    searchInput.value = "";
    state.results = [];
    await refresh();
  } catch (err) {
    console.error(err);
    toast("Couldn't add that film. Please try again.", "error");
    submitBtn.disabled = false;
    label.textContent = "Add to the wheel";
  }
});
} // end setupSuggest

// ---------- Spinning (wheel page) ----------
if (IS_WHEEL_PAGE) {
  $("#spin-btn").addEventListener("click", spin);
  $("#hub").addEventListener("click", spin);
  $("#fs-btn").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  });
  if (!document.documentElement.requestFullscreen) $("#fs-btn").hidden = true;
}

async function spin() {
  if (!state.admin || state.spinning || !state.wheelFilms.length) return;
  sound.unlock();
  const list = state.wheelFilms;
  const winner = randomInt(list.length);
  const film = list[winner];

  state.spinning = true;
  document.body.classList.add("spinning");
  updateSpinUI();
  sound.startSpin(SPIN_MS / 1000);
  snow.gust(3);

  await wheel.spin(winner, SPIN_MS);

  wheel.highlight(winner);
  const r = $("#wheel-wrap").getBoundingClientRect();
  confetti.celebrate(r.left + r.width / 2, r.top + r.height / 2);
  snow.gust(5);
  document.body.classList.remove("spinning");

  state.overlayFilmId = film.id; // hold the wheel still until the reveal closes
  store.markWatched(film.id).catch((e) => {
    console.error(e);
    toast("Couldn't take the film off the wheel. Try signing in again.", "error");
  });

  await sleep(1500);
  state.spinning = false;
  updateSpinUI();
  openFilm(film, { winner: true });
  confetti.rain(3200);
}

function randomInt(n) {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
}

// ---------- Full-page film view ----------
const reveal = $("#reveal");

function openFilm(film, { winner }) {
  state.overlayFilmId = film.id;
  renderReveal(film, winner);
  reveal.hidden = false;
  document.body.classList.add("lock");
  reveal.querySelector(".close-x").focus({ preventScroll: true });

  // Freshen streaming info in the background (it changes over time).
  if (!movies.demo && film.tmdbId) {
    movies.details(film.tmdbId).then((fresh) => {
      if (state.overlayFilmId !== film.id) return;
      const slot = $("#reveal-providers");
      if (slot) slot.innerHTML = providersHtml(fresh.providers);
      if (state.admin) store.updateDetails(film.id, fresh).catch(() => {});
    }).catch(() => {});
  }
}

function renderReveal(film, winner) {
  const d = film.details || {};
  const backdrop = img(d.backdrop, "w1280") || img(d.poster, "w780");
  const meta = [
    d.year && `<span>${esc(d.year)}</span>`,
    d.cert && `<span class="cert">${esc(d.cert)}</span>`,
    d.runtime && `<span>${fmtRuntime(d.runtime)}</span>`,
    d.rating && `<span class="rating">★ ${d.rating}</span>`,
  ].filter(Boolean).join("");
  const genres = (d.genres || []).length ? `<div class="chips">${d.genres.map((g) => `<span class="chip">${esc(g)}</span>`).join("")}</div>` : "";
  const director = d.director?.length ? `<p class="director">Directed by <strong>${esc(d.director.join(" & "))}</strong></p>` : "";
  const cast = (d.cast || []).length
    ? `<section class="r-section"><h3>Starring</h3><div class="cast-row">${d.cast.map((c) => `
        <div class="cast">
          <div class="cast-photo">${c.photo ? `<img src="${img(c.photo, "w185")}" alt="" loading="lazy">` : esc((c.name || "?")[0])}</div>
          <div class="cast-name">${esc(c.name)}</div>
          <div class="cast-char">${esc(c.character)}</div>
        </div>`).join("")}</div></section>`
    : "";

  reveal.classList.toggle("winner", !!winner);
  reveal.innerHTML = `
    ${backdrop ? `<div class="reveal-bg" style="background-image:url('${backdrop}')"></div>` : ""}
    <div class="reveal-scroll">
      <button type="button" class="close-x" data-close-reveal aria-label="Back to the wheel">×</button>
      <div class="reveal-inner">
        ${winner ? `<p class="reveal-kicker">✨ Tonight we're watching ✨</p>` : ""}
        <div class="reveal-head">
          <div class="reveal-poster">${posterHtml(film, "w500")}</div>
          <div class="reveal-info">
            <h2 class="reveal-title">${esc(film.title)}</h2>
            <div class="meta">${meta}</div>
            ${genres}
            ${d.tagline ? `<p class="tagline">“${esc(d.tagline)}”</p>` : ""}
            <p class="overview">${esc(d.overview || "No synopsis available, so it'll be a surprise!")}</p>
            ${director}
            ${chipsHtml(film.suggesters, "Suggested by")}
            <div class="reveal-actions">
              ${d.trailer ? `<button type="button" class="btn btn-primary" data-trailer="${esc(d.trailer)}">▶ Watch the trailer</button>` : ""}
              <button type="button" class="btn btn-ghost" data-close-reveal>Back to the wheel</button>
              ${winner ? `<button type="button" class="btn btn-ghost admin-only" data-putback="${film.id}">Put it back on the wheel</button>` : ""}
            </div>
          </div>
        </div>
        <section class="r-section"><h3>Where to watch in the UK</h3><div id="reveal-providers">${providersHtml(d.providers)}</div></section>
        ${cast}
      </div>
    </div>`;
}

function providersHtml(p) {
  if (movies.demo) return `<p class="prov-note">Streaming info appears here once the TMDB key is added.</p>`;
  if (!p || (!p.stream?.length && !p.rent?.length && !p.buy?.length)) {
    return `<p class="prov-note">Not streaming in the UK right now. Time to dig out the DVD!</p>`;
  }
  const group = (label, list) => list?.length
    ? `<div class="prov-group"><div class="prov-label">${label}</div><div class="prov-list">${list.map((x) => `
        <a class="prov" href="${esc(p.link || "#")}" target="_blank" rel="noopener">
          ${x.logo ? `<img src="${img(x.logo, "w92")}" alt="">` : ""}<span>${esc(x.name)}</span>
        </a>`).join("")}</div></div>`
    : "";
  return group("Stream", p.stream) + group("Rent", p.rent) + group("Buy", p.buy);
}

reveal.addEventListener("click", async (e) => {
  const tr = e.target.closest("[data-trailer]");
  if (tr) return openTrailer(tr.dataset.trailer);
  const pb = e.target.closest("[data-putback]");
  if (pb) {
    await guarded(() => store.unwatch(Number(pb.dataset.putback)), "Back on the wheel. Spin again!");
    closeReveal();
    refresh();
    return;
  }
  if (e.target.closest("[data-close-reveal]")) closeReveal();
});

function closeReveal() {
  reveal.hidden = true;
  reveal.innerHTML = "";
  document.body.classList.remove("lock");
  state.overlayFilmId = null;
  if (wheel) {
    wheel.highlight(null);
    if (state.wheelDirty) syncWheel();
  }
}

// ---------- Trailer ----------
const trailerModal = $("#trailer-modal");
function openTrailer(key) {
  $("#trailer-slot").innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0" title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  trailerModal.hidden = false;
}
function closeTrailer() {
  trailerModal.hidden = true;
  $("#trailer-slot").innerHTML = "";
}
trailerModal.addEventListener("click", (e) => {
  if (e.target === trailerModal || e.target.closest("[data-close]")) closeTrailer();
});

// ---------- Wheelmaster sign in ----------
const loginModal = $("#login-modal");
$("#admin-btn").addEventListener("click", async () => {
  if (state.admin) { await store.signOut(); toast("Signed out. See you next spin!"); return; }
  $("#login-error").hidden = true;
  loginModal.hidden = false;
  $("#login-email").focus();
});
loginModal.addEventListener("click", (e) => {
  if (e.target === loginModal || e.target.closest("[data-close]")) loginModal.hidden = true;
});
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#login-error");
  err.hidden = true;
  try {
    await store.signIn($("#login-email").value.trim(), $("#login-password").value);
    loginModal.hidden = true;
    $("#login-password").value = "";
    toast("Welcome, Wheelmaster ✨");
  } catch (ex) {
    err.textContent = "That email or password isn't right.";
    err.hidden = false;
  }
});

// ---------- Keyboard ----------
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!trailerModal.hidden) closeTrailer();
  else if (!reveal.hidden) closeReveal();
  else if (!loginModal.hidden) loginModal.hidden = true;
});

// ---------- Toasts ----------
function toast(msg, kind = "") {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $("#toasts").appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 320);
  }, 4200);
}
