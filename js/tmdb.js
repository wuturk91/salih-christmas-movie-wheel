import { MOCK_FILMS } from "./mock.js";

const IMG = "https://image.tmdb.org/t/p/";

/** Full image URL for a TMDB path, or null. Sizes: w92 w185 w342 w500 w780 w1280 original */
export const img = (path, size = "w342") => (path ? `${IMG}${size}${path}` : null);

export function createMovieSource(cfg) {
  return cfg.TMDB_API_KEY ? tmdbSource(cfg.TMDB_API_KEY.trim()) : mockSource();
}

function tmdbSource(key) {
  const base = "https://api.themoviedb.org/3";
  // Accept either the short v3 "API Key" or the long v4 "Read Access Token".
  const bearer = key.length > 60;

  async function get(path, params = {}, signal) {
    const url = new URL(base + path);
    if (!bearer) url.searchParams.set("api_key", key);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = await fetch(url, {
      signal,
      headers: bearer ? { Authorization: `Bearer ${key}` } : undefined,
    });
    if (!res.ok) throw new Error(`TMDB ${res.status}`);
    return res.json();
  }

  return {
    demo: false,

    async search(query, signal) {
      const data = await get("/search/movie", { query, include_adult: "false", language: "en-GB", page: "1" }, signal);
      return (data.results || [])
        .sort((a, b) => (b.popularity || 0) * score(b, query) - (a.popularity || 0) * score(a, query))
        .slice(0, 8)
        .map((m) => ({
          tmdbId: m.id,
          title: m.title,
          year: (m.release_date || "").slice(0, 4),
          poster: m.poster_path,
          overview: m.overview,
        }));
    },

    async details(id) {
      const d = await get(`/movie/${id}`, {
        append_to_response: "credits,videos,watch/providers,release_dates",
        language: "en-GB",
      });
      const gb = d["watch/providers"]?.results?.GB;
      const vids = (d.videos?.results || []).filter((v) => v.site === "YouTube");
      const trailer =
        vids.find((v) => v.type === "Trailer" && v.official) ||
        vids.find((v) => v.type === "Trailer") ||
        vids.find((v) => v.type === "Teaser") ||
        vids[0];
      const gbRelease = d.release_dates?.results?.find((r) => r.iso_3166_1 === "GB");
      return {
        tmdbId: d.id,
        title: d.title,
        year: (d.release_date || "").slice(0, 4),
        runtime: d.runtime || null,
        overview: d.overview || "",
        tagline: d.tagline || "",
        poster: d.poster_path || null,
        backdrop: d.backdrop_path || null,
        genres: (d.genres || []).map((g) => g.name),
        rating: d.vote_average ? Math.round(d.vote_average * 10) / 10 : null,
        cert: gbRelease?.release_dates?.map((r) => r.certification).find(Boolean) || "",
        director: (d.credits?.crew || []).filter((c) => c.job === "Director").map((c) => c.name).slice(0, 2),
        cast: (d.credits?.cast || []).slice(0, 14).map((c) => ({ name: c.name, character: c.character, photo: c.profile_path })),
        trailer: trailer?.key || null,
        providers: gb
          ? {
              link: gb.link || null,
              stream: providers([...(gb.flatrate || []), ...(gb.free || []), ...(gb.ads || [])]),
              rent: providers(gb.rent),
              buy: providers(gb.buy),
            }
          : null,
      };
    },
  };
}

// Nudge exact-ish title matches above merely popular ones.
function score(m, q) {
  const t = (m.title || "").toLowerCase();
  const s = q.toLowerCase().trim();
  if (t === s) return 4;
  if (t.startsWith(s)) return 2;
  return 1;
}

function providers(list) {
  const seen = new Set();
  return (list || [])
    .filter((p) => !seen.has(p.provider_name) && seen.add(p.provider_name))
    .slice(0, 10)
    .map((p) => ({ name: p.provider_name, logo: p.logo_path }));
}

function mockSource() {
  return {
    demo: true,
    async search(query) {
      await new Promise((r) => setTimeout(r, 180));
      const q = query.toLowerCase().trim();
      return MOCK_FILMS.filter((f) => f.title.toLowerCase().includes(q))
        .slice(0, 8)
        .map(({ tmdbId, title, year, poster, overview }) => ({ tmdbId, title, year, poster, overview }));
    },
    async details(id) {
      const f = MOCK_FILMS.find((m) => m.tmdbId === id);
      if (!f) throw new Error("Not found");
      return { ...f };
    },
  };
}
