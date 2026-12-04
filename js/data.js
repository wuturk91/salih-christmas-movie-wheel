import { MOCK_FILMS, MOCK_SEED } from "./mock.js";

/*
  A store holds the shared list of films.
  Film: { id, tmdbId, title, details, createdAt, watchedAt, suggesters: [names] }
  suggest() returns "added" | "joined" | "already" | "watched"
*/
export async function createStore(cfg) {
  if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) return supabaseStore(cfg);
  return localStore();
}

async function supabaseStore(cfg) {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  const sb = createClient(cfg.SUPABASE_URL.trim(), cfg.SUPABASE_ANON_KEY.trim());

  const check = ({ data, error }) => {
    if (error) throw error;
    return data;
  };
  const toFilm = (r) => ({
    id: r.id,
    tmdbId: r.tmdb_id,
    title: r.title,
    details: r.details || {},
    createdAt: r.created_at,
    watchedAt: r.watched_at,
    suggesters: (r.suggestions || [])
      .slice()
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((s) => s.name),
  });

  return {
    demo: false,

    async list() {
      const rows = check(
        await sb
          .from("films")
          .select("id,tmdb_id,title,details,created_at,watched_at,suggestions(name,created_at)")
          .order("created_at", { ascending: true })
      );
      return rows.map(toFilm);
    },

    async suggest(details, name) {
      return check(
        await sb.rpc("suggest_film", {
          p_tmdb_id: details.tmdbId,
          p_title: details.title,
          p_details: details,
          p_name: name,
        })
      );
    },

    async markWatched(id) {
      check(await sb.from("films").update({ watched_at: new Date().toISOString() }).eq("id", id));
    },
    async unwatch(id) {
      check(await sb.from("films").update({ watched_at: null }).eq("id", id));
    },
    async updateDetails(id, details) {
      check(await sb.from("films").update({ details }).eq("id", id));
    },
    async remove(id) {
      check(await sb.from("films").delete().eq("id", id));
    },

    // Settings live in their own table (supabase/02-settings.sql).
    // If that hasn't been run yet, everything reads as "off".
    async getSettings() {
      const { data, error } = await sb.from("settings").select("key,value");
      if (error) return {};
      return Object.fromEntries(data.map((r) => [r.key, r.value]));
    },
    async setSetting(key, value) {
      check(await sb.from("settings").upsert({ key, value, updated_at: new Date().toISOString() }));
    },

    onChange(cb) {
      let t;
      const fire = () => {
        clearTimeout(t);
        t = setTimeout(cb, 250);
      };
      sb.channel("wheel")
        .on("postgres_changes", { event: "*", schema: "public", table: "films" }, fire)
        .on("postgres_changes", { event: "*", schema: "public", table: "suggestions" }, fire)
        .on("postgres_changes", { event: "*", schema: "public", table: "settings" }, fire)
        .subscribe();
      document.addEventListener("visibilitychange", () => !document.hidden && fire());
      setInterval(() => !document.hidden && fire(), 45000); // safety net if live updates drop
    },

    onAuth(cb) {
      // Token refreshes also fire here; only pass on real sign-in changes.
      let last;
      const emit = (v) => { if (v !== last) { last = v; cb(v); } };
      sb.auth.getSession().then(({ data }) => emit(!!data.session));
      sb.auth.onAuthStateChange((_event, session) => emit(!!session));
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async signOut() {
      await sb.auth.signOut();
    },
  };
}

function localStore() {
  const KEY = "salih-wheel-preview-v1";
  const ADMIN_KEY = KEY + "-admin";
  const listeners = new Set();
  const authListeners = new Set();

  const seed = () => {
    const now = Date.now();
    return {
      nextId: MOCK_SEED.length + 1,
      films: MOCK_SEED.map(([idx, names], i) => {
        const d = MOCK_FILMS[idx];
        return {
          id: i + 1,
          tmdbId: d.tmdbId,
          title: d.title,
          details: { ...d },
          createdAt: new Date(now - (MOCK_SEED.length - i) * 3600e3).toISOString(),
          watchedAt: null,
          suggesters: names,
        };
      }),
    };
  };

  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { data = seed(); }
  let admin = localStorage.getItem(ADMIN_KEY) === "1";
  const SETTINGS_KEY = KEY + "-settings";
  const readSettings = () => { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; } };

  const emit = () => listeners.forEach((f) => f());
  const save = () => {
    localStorage.setItem(KEY, JSON.stringify(data));
    emit();
  };
  const find = (id) => data.films.find((f) => f.id === id);

  addEventListener("storage", (e) => {
    if (e.key === KEY) {
      try { data = JSON.parse(e.newValue) || seed(); } catch { data = seed(); }
      emit();
    } else if (e.key === SETTINGS_KEY) emit();
  });

  return {
    demo: true,
    async list() {
      return JSON.parse(JSON.stringify(data.films));
    },
    async suggest(details, rawName) {
      const name = rawName.trim();
      const f = data.films.find((x) => x.tmdbId === details.tmdbId);
      if (!f) {
        data.films.push({
          id: data.nextId++,
          tmdbId: details.tmdbId,
          title: details.title,
          details,
          createdAt: new Date().toISOString(),
          watchedAt: null,
          suggesters: [name],
        });
        save();
        return "added";
      }
      if (f.watchedAt) return "watched";
      if (f.suggesters.some((s) => s.toLowerCase() === name.toLowerCase())) return "already";
      f.suggesters.push(name);
      save();
      return "joined";
    },
    async markWatched(id) { const f = find(id); if (f) { f.watchedAt = new Date().toISOString(); save(); } },
    async unwatch(id) { const f = find(id); if (f) { f.watchedAt = null; save(); } },
    async updateDetails(id, details) { const f = find(id); if (f) { f.details = details; save(); } },
    async remove(id) { data.films = data.films.filter((f) => f.id !== id); save(); },
    async getSettings() { return readSettings(); },
    async setSetting(key, value) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...readSettings(), [key]: value }));
      emit();
    },
    onChange(cb) { listeners.add(cb); },
    onAuth(cb) { authListeners.add(cb); cb(admin); },
    async signIn() {
      admin = true;
      localStorage.setItem(ADMIN_KEY, "1");
      authListeners.forEach((f) => f(true));
    },
    async signOut() {
      admin = false;
      localStorage.removeItem(ADMIN_KEY);
      authListeners.forEach((f) => f(false));
    },
  };
}
