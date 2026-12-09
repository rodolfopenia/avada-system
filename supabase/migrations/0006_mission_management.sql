-- Administrar una misión: participantes y sus gastos, escenarios y PNJ.
-- Todo esto lo maneja únicamente quien dirige la misión (master).

create function public.is_master(p_adventure_id int)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.adventures where id = p_adventure_id and master_id = auth.uid()
  )
$$;

revoke execute on function public.is_master(int) from public, anon;
grant execute on function public.is_master(int) to authenticated;

-- Participantes ---------------------------------------------------------------

alter table public.adventure_participants
  add column role text not null default 'player' check (role in ('player', 'judge')),
  -- Copia de cómo empieza el personaje. Solo lo necesario para jugar.
  add column snapshot jsonb;

grant update (role), delete on public.adventure_participants to authenticated;

create policy "master reads participants" on public.adventure_participants
  for select to authenticated using (public.is_master(adventure_id));

create policy "master removes participants" on public.adventure_participants
  for delete to authenticated using (public.is_master(adventure_id));

-- El rol de juez solo existe en las misiones de prueba.
create policy "master sets roles" on public.adventure_participants
  for update to authenticated
  using (public.is_master(adventure_id))
  with check (
    public.is_master(adventure_id)
    and (role = 'player' or exists (select 1 from public.adventures a where a.id = adventure_id and a.is_trial))
  );

-- Personajes que se pueden agregar: los que ya tienen la ficha cargada.
create function public.participant_candidates(p_adventure_id int)
returns table (id uuid, name text, avatar_url text)
language sql stable security definer
set search_path = ''
as $$
  select c.id, c.name, c.avatar_url
  from public.characters c
  join public.character_sheets s on s.character_id = c.id
  where public.is_master(p_adventure_id)
    and not exists (
      select 1 from public.adventure_participants p
      where p.adventure_id = p_adventure_id and p.character_id = c.id
    )
  order by c.name
$$;

-- Agrega un participante (o vuelve a copiar su ficha). El master no puede leer la
-- ficha completa: aquí se copia solo lo de juego y las descripciones física y
-- psicológica. Historia, familia y multicuentas se quedan fuera.
create function public.add_participant(p_adventure_id int, p_character_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_master(p_adventure_id) then
    raise exception 'not allowed';
  end if;

  insert into public.adventure_participants (adventure_id, character_id, snapshot)
  select p_adventure_id, c.id, jsonb_build_object(
    'name', c.name,
    'avatar_url', c.avatar_url,
    'sheet', jsonb_build_object(
      'fields', coalesce((
        select jsonb_object_agg(f.key, f.value)
        from jsonb_each(s.data -> 'fields') f
        where f.key in ('Etapa', 'Edad', 'Casa', 'Raza', 'Descripción Física', 'Descripción Psicológica',
                        'Puntos de Destino', 'Puntos de Destino Actuales')
      ), '{}'),
      'attributes', s.data -> 'attributes',
      'skills', s.data -> 'skills',
      'arcana', s.data -> 'arcana',
      'talents', s.data -> 'talents',
      'backgrounds', s.data -> 'backgrounds',
      'advantages', s.data -> 'advantages',
      'specializations', s.data -> 'specializations',
      'languages', s.data -> 'languages',
      'feats', s.data -> 'feats',
      'titles', '[]'::jsonb,
      'issues', '[]'::jsonb
    )
  )
  from public.characters c
  join public.character_sheets s on s.character_id = c.id
  where c.id = p_character_id
  on conflict (adventure_id, character_id) do update set snapshot = excluded.snapshot;

  if not found then
    raise exception 'sheet not found';
  end if;
end;
$$;

revoke execute on function public.participant_candidates(int) from public, anon;
revoke execute on function public.add_participant(int, uuid) from public, anon;
grant execute on function public.participant_candidates(int) to authenticated;
grant execute on function public.add_participant(int, uuid) to authenticated;

-- El master necesita leer los arcanos inventados de sus participantes.
create policy "master reads participant arcana" on public.arcana
  for select to authenticated
  using (
    is_invented
    and exists (
      select 1 from public.adventure_participants p
      where public.is_master(p.adventure_id)
        and p.snapshot -> 'sheet' -> 'arcana' @> jsonb_build_array(jsonb_build_object('id', arcana.id))
    )
  );

-- Gastos, escenarios y PNJ ----------------------------------------------------

create table public.resource_entries (
  id bigint generated always as identity primary key,
  adventure_id int not null,
  character_id uuid not null,
  turn int not null check (turn between 1 and 999),
  resource text not null check (length(resource) between 1 and 200),
  amount int not null check (amount <> 0 and amount between -999 and 999),  -- negativo: recupera
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now(),
  foreign key (adventure_id, character_id)
    references public.adventure_participants (adventure_id, character_id) on delete cascade
);

create table public.scenarios (
  id int generated always as identity primary key,
  adventure_id int not null references public.adventures (id) on delete cascade,
  name text not null check (length(name) between 1 and 150),
  time_of_day text not null default '' check (length(time_of_day) <= 100),
  description text not null default '' check (length(description) <= 5000)
);

create table public.npcs (
  id int generated always as identity primary key,
  adventure_id int not null references public.adventures (id) on delete cascade,
  name text not null check (length(name) between 1 and 150),
  image_url text check (image_url like 'https://%' and length(image_url) <= 500),
  appeared boolean not null default false,        -- apareció en escena
  data jsonb not null default '{}' check (pg_column_size(data) < 40000)
);

create index on public.resource_entries (adventure_id, character_id);
create index on public.scenarios (adventure_id);
create index on public.npcs (adventure_id);

alter table public.resource_entries enable row level security;
alter table public.scenarios enable row level security;
alter table public.npcs enable row level security;

revoke all on public.resource_entries, public.scenarios, public.npcs from anon, authenticated;
grant select, insert, delete on public.resource_entries to authenticated;
grant select, insert, update, delete on public.scenarios, public.npcs to authenticated;

create policy "master manages entries" on public.resource_entries
  for all to authenticated
  using (public.is_master(adventure_id)) with check (public.is_master(adventure_id));
create policy "master manages scenarios" on public.scenarios
  for all to authenticated
  using (public.is_master(adventure_id)) with check (public.is_master(adventure_id));
create policy "master manages npcs" on public.npcs
  for all to authenticated
  using (public.is_master(adventure_id)) with check (public.is_master(adventure_id));
