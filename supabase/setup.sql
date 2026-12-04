-- The Salih (and Spain) Christmas Movie Wheel: database setup.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run.
-- Safe to run more than once.

create table if not exists public.films (
  id          bigint generated always as identity primary key,
  tmdb_id     integer not null unique,
  title       text not null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  watched_at  timestamptz
);

create table if not exists public.suggestions (
  id          bigint generated always as identity primary key,
  film_id     bigint not null references public.films(id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  created_at  timestamptz not null default now()
);

-- One name per film (case-insensitive), so a film is never listed twice
-- and nobody's name appears twice on the same film.
create unique index if not exists suggestions_one_name_per_film
  on public.suggestions (film_id, lower(btrim(name)));

alter table public.films enable row level security;
alter table public.suggestions enable row level security;

grant select on public.films, public.suggestions to anon, authenticated;
grant update, delete on public.films to authenticated;
grant delete on public.suggestions to authenticated;

-- Everyone can see the wheel.
drop policy if exists "Anyone can read films" on public.films;
create policy "Anyone can read films" on public.films
  for select to anon, authenticated using (true);

drop policy if exists "Anyone can read suggestions" on public.suggestions;
create policy "Anyone can read suggestions" on public.suggestions
  for select to anon, authenticated using (true);

-- Only the Wheelmaster (the single signed-in account) can change things.
-- Public sign-ups are switched off in the dashboard, so "authenticated" means you.
drop policy if exists "Wheelmaster updates films" on public.films;
create policy "Wheelmaster updates films" on public.films
  for update to authenticated using (true) with check (true);

drop policy if exists "Wheelmaster deletes films" on public.films;
create policy "Wheelmaster deletes films" on public.films
  for delete to authenticated using (true);

drop policy if exists "Wheelmaster deletes suggestions" on public.suggestions;
create policy "Wheelmaster deletes suggestions" on public.suggestions
  for delete to authenticated using (true);

-- Suggesting a film goes through this one function. It adds the film if it's
-- new, or adds the person's name to it if it's already there.
-- Returns: 'added' | 'joined' | 'already' | 'watched'
create or replace function public.suggest_film(
  p_tmdb_id integer,
  p_title   text,
  p_details jsonb,
  p_name    text
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_film public.films%rowtype;
  v_rows integer;
begin
  if char_length(v_name) = 0 or char_length(v_name) > 40 then
    raise exception 'Please give a name (40 characters max)';
  end if;
  if p_tmdb_id is null or coalesce(btrim(p_title), '') = '' then
    raise exception 'Missing film';
  end if;
  if pg_column_size(p_details) > 200000 then
    raise exception 'Film details too large';
  end if;

  select * into v_film from public.films where tmdb_id = p_tmdb_id;

  if not found then
    insert into public.films (tmdb_id, title, details)
    values (p_tmdb_id, left(btrim(p_title), 300), coalesce(p_details, '{}'::jsonb))
    on conflict (tmdb_id) do nothing
    returning * into v_film;

    if v_film.id is not null then
      insert into public.suggestions (film_id, name) values (v_film.id, v_name);
      return 'added';
    end if;
    -- Someone added the same film at the same moment: treat as existing.
    select * into v_film from public.films where tmdb_id = p_tmdb_id;
  end if;

  if v_film.watched_at is not null then
    return 'watched';
  end if;

  insert into public.suggestions (film_id, name) values (v_film.id, v_name)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  return case when v_rows > 0 then 'joined' else 'already' end;
end;
$$;

revoke all on function public.suggest_film(integer, text, jsonb, text) from public;
grant execute on function public.suggest_film(integer, text, jsonb, text) to anon, authenticated;

-- Live updates: the page refreshes by itself when anyone adds a film.
do $$
begin
  alter publication supabase_realtime add table public.films;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.suggestions;
exception when duplicate_object then null;
end $$;
