# The Salih (and Spain) Christmas Movie Wheel

A static site: family members suggest films (search as you type), the Wheelmaster spins, and the winner gets a full-page reveal with cast, runtime and UK streaming info.

- Hosting: GitHub Pages (free)
- Shared list: Supabase free tier
- Film data: TMDB (free API key)
- Music: synthesised in the browser (public domain Jingle Bells), no audio files

## Preview locally

```bash
cd salih-christmas-movie-wheel
python -m http.server 8765
```

Open http://127.0.0.1:8765. With `js/config.js` empty it runs in preview mode, using a made-up film list saved in your browser. Any email and password works for Wheelmaster sign-in.

## Go live

### 1. TMDB key (5 min)
1. Sign up at https://www.themoviedb.org/signup
2. Settings > API > request a key (Developer, personal/non-commercial).
3. Copy the **API Key** into `TMDB_API_KEY` in `js/config.js`.

### 2. Supabase (10 min)
1. https://supabase.com > sign in with GitHub > **New project** (region: London). Free plan.
2. **SQL Editor** > New query > paste all of `supabase/setup.sql` > **Run**. Then do the same with `supabase/02-settings.sql` (the Wheelmaster's "More names, bigger slice" switch).
3. **Authentication > Sign In / Providers**: turn **off** "Allow new users to sign up".
4. **Authentication > Users > Add user > Create new user**: your email + a password, tick **Auto Confirm User**. This is the Wheelmaster account.
5. **Project Settings > API Keys** (or **Data API**): copy the **Project URL** and the **anon / publishable** key into `js/config.js`.

### 3. GitHub Pages
1. Push this folder to a GitHub repo.
2. Repo **Settings > Pages**: Source "Deploy from a branch", branch `main`, folder `/ (root)`.
3. The site appears at `https://<username>.github.io/<repo>/` within a minute or two.

## Notes
- The keys in `config.js` are designed to be public. The database rules only let visitors read the list and suggest films; only the signed-in Wheelmaster can spin results, remove films or put them back.
- Supabase pauses free projects after 7 days with no visits. Just un-pause it from the dashboard if that happens.
- iPhones on silent mode mute web audio. Flip the switch for the music.
