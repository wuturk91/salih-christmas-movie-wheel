-- Wheel settings (run once in Supabase > SQL Editor, after setup.sql).
-- Safe to run again.
--
-- Holds switches only the Wheelmaster can change, such as
-- "weighted": bigger slices for films more people suggested.

create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;

grant select on public.settings to anon, authenticated;
grant insert, update on public.settings to authenticated;

drop policy if exists "Anyone can read settings" on public.settings;
create policy "Anyone can read settings" on public.settings
  for select to anon, authenticated using (true);

drop policy if exists "Wheelmaster adds settings" on public.settings;
create policy "Wheelmaster adds settings" on public.settings
  for insert to authenticated with check (true);

drop policy if exists "Wheelmaster changes settings" on public.settings;
create policy "Wheelmaster changes settings" on public.settings
  for update to authenticated using (true) with check (true);

insert into public.settings (key, value) values ('weighted', 'false')
  on conflict (key) do nothing;

do $$
begin
  alter publication supabase_realtime add table public.settings;
exception when duplicate_object then null;
end $$;
