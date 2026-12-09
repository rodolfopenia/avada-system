-- Turnos de una misión. Los recursos de los personajes solo cambian dentro de un turno.

create table public.turns (
  adventure_id int not null references public.adventures (id) on delete cascade,
  number int not null check (number between 1 and 999),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  primary key (adventure_id, number),
  check (ends_at > starts_at)
);

-- Si ya se anotaron gastos antes de existir los turnos, se crean sus turnos.
insert into public.turns (adventure_id, number, starts_at, ends_at)
select distinct adventure_id, turn, now(), now() + interval '3 days' from public.resource_entries;

alter table public.resource_entries
  add foreign key (adventure_id, turn) references public.turns (adventure_id, number) on delete cascade;

-- Lo que pasa con cada participante en un turno: posteo, grupo y escenario.
create table public.turn_participants (
  adventure_id int not null,
  turn int not null,
  character_id uuid not null,
  status text check (status in ('posted', 'absent', 'excused')),   -- vacío: pendiente
  posted_at timestamptz,
  group_no int check (group_no between 1 and 999),                 -- vacío: está solo
  scenario_id int references public.scenarios (id) on delete set null,
  primary key (adventure_id, turn, character_id),
  foreign key (adventure_id, turn) references public.turns (adventure_id, number) on delete cascade,
  foreign key (adventure_id, character_id)
    references public.adventure_participants (adventure_id, character_id) on delete cascade
);

-- Retirar a alguien de la misión sin borrar su historial.
alter table public.adventure_participants add column retired boolean not null default false;
grant update (retired) on public.adventure_participants to authenticated;

alter table public.turns enable row level security;
alter table public.turn_participants enable row level security;

revoke all on public.turns, public.turn_participants from anon, authenticated;
grant select, insert, update, delete on public.turns, public.turn_participants to authenticated;

create policy "master manages turns" on public.turns
  for all to authenticated
  using (public.is_master(adventure_id)) with check (public.is_master(adventure_id));
create policy "master manages turn participants" on public.turn_participants
  for all to authenticated
  using (public.is_master(adventure_id)) with check (public.is_master(adventure_id));
