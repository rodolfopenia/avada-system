-- Lo mínimo para el inicio: personajes, su bóveda y sus aventuras.
-- Por ahora los datos los carga el admin desde Supabase; la web solo lee.

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null unique,
  avatar_url text check (avatar_url like 'https://%'),
  current_beans int not null default 0 check (current_beans >= 0),  -- grageas actuales
  total_beans int not null default 0 check (total_beans >= 0),      -- grageas ganadas en total
  created_at timestamptz not null default now()
);

create table public.adventures (
  id int generated always as identity primary key,
  kind text not null check (kind in ('mission', 'event')),          -- misión o acontecimiento
  title text not null,
  starts_on date not null,
  status text not null default 'active' check (status in ('active', 'finished'))
);

create table public.adventure_participants (
  adventure_id int not null references public.adventures (id) on delete cascade,
  character_id uuid not null references public.characters (id) on delete cascade,
  primary key (adventure_id, character_id)
);

create index on public.characters (user_id);
create index on public.adventure_participants (character_id);

alter table public.characters enable row level security;
alter table public.adventures enable row level security;
alter table public.adventure_participants enable row level security;

revoke all on public.characters, public.adventures, public.adventure_participants from anon, authenticated;
grant select on public.characters, public.adventures, public.adventure_participants to authenticated;

create policy "read own characters" on public.characters
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "read adventures" on public.adventures
  for select to authenticated
  using (true);

create policy "read own participation" on public.adventure_participants
  for select to authenticated
  using (character_id in (select id from public.characters where user_id = (select auth.uid())));

-- Cada jugador ve los arcanos que inventaron sus personajes.
-- Se compara por nombre: solo es seguro mientras los jugadores no puedan
-- crear ni renombrar personajes. Si eso cambia, hay que enlazar por id.
create policy "read own invented arcana" on public.arcana
  for select to authenticated
  using (author_name in (select name from public.characters where user_id = (select auth.uid())));
