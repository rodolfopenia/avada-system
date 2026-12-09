-- Cierre de turnos, posteo en un clic y tiradas.

-- Un turno abierto es un borrador: sus cambios se aplican al cerrarlo.
alter table public.turns add column closed_at timestamptz;

create function public.turn_is_open(p_adventure_id int, p_turn int)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.turns
    where adventure_id = p_adventure_id and number = p_turn and closed_at is null
  )
$$;

revoke execute on function public.turn_is_open(int, int) from public, anon;
grant execute on function public.turn_is_open(int, int) to authenticated;

-- El posteo se guarda como rápido, normal o lento (la columna posted_at ya no se usa).
alter table public.turn_participants drop constraint turn_participants_status_check;

update public.turn_participants p set status = case
    when p.posted_at <= t.starts_at + interval '24 hours' then 'fast'
    when p.posted_at >= t.ends_at - interval '12 hours' then 'late'
    else 'normal'
  end
from public.turns t
where t.adventure_id = p.adventure_id and t.number = p.turn and p.status = 'posted';

alter table public.turn_participants
  add constraint turn_participants_status_check check (status in ('fast', 'normal', 'late', 'absent', 'excused'));

-- Un turno cerrado no se puede modificar: primero hay que reabrirlo.
drop policy "master manages entries" on public.resource_entries;
create policy "master reads entries" on public.resource_entries
  for select to authenticated using (public.is_master(adventure_id));
create policy "master adds entries" on public.resource_entries
  for insert to authenticated
  with check (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn));
create policy "master deletes entries" on public.resource_entries
  for delete to authenticated
  using (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn));

drop policy "master manages turn participants" on public.turn_participants;
create policy "master reads turn participants" on public.turn_participants
  for select to authenticated using (public.is_master(adventure_id));
create policy "master adds turn participants" on public.turn_participants
  for insert to authenticated
  with check (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn));
create policy "master updates turn participants" on public.turn_participants
  for update to authenticated
  using (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn))
  with check (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn));

-- Tiradas ----------------------------------------------------------------------

create table public.rolls (
  id bigint generated always as identity primary key,
  adventure_id int not null,
  turn int not null,
  die int check (die between 1 and 10),             -- vacío cuando se usa una Proeza
  data jsonb not null check (pg_column_size(data) < 10000),
  justification text not null default '' check (length(justification) <= 2000),
  consequence text not null default '' check (length(consequence) <= 2000),
  voided boolean not null default false,            -- relanzada o anulada
  created_at timestamptz not null default now(),
  foreign key (adventure_id, turn) references public.turns (adventure_id, number) on delete cascade
);

create index on public.rolls (adventure_id, turn);

-- Para devolver el Punto de Destino si la tirada se anula.
alter table public.resource_entries
  add column roll_id bigint references public.rolls (id) on delete cascade;

alter table public.rolls enable row level security;
revoke all on public.rolls from anon, authenticated;
-- No hay permiso para insertar ni para cambiar el dado: eso solo lo hace make_roll.
grant select, update (justification, consequence) on public.rolls to authenticated;

create policy "master reads rolls" on public.rolls
  for select to authenticated using (public.is_master(adventure_id));
create policy "master explains rolls" on public.rolls
  for update to authenticated
  using (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn))
  with check (public.is_master(adventure_id));

create function public.void_roll(p_id bigint)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.rolls;
begin
  select * into r from public.rolls where id = p_id;
  if r.id is null or not public.is_master(r.adventure_id) or not public.turn_is_open(r.adventure_id, r.turn) then
    raise exception 'not allowed';
  end if;
  update public.rolls set voided = true where id = p_id;
  delete from public.resource_entries where roll_id = p_id;
end;
$$;

-- Lanza el dado dentro de la base de datos, con azar criptográfico.
create function public.make_roll(
  p_adventure_id int,
  p_turn int,
  p_data jsonb,
  p_justification text default '',
  p_destiny text default 'none',           -- none | point | feat
  p_character_id uuid default null,        -- quién gasta el Punto de Destino
  p_replaces bigint default null
)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_die int;
  v_byte int;
  v_id bigint;
begin
  if not public.is_master(p_adventure_id) or not public.turn_is_open(p_adventure_id, p_turn) then
    raise exception 'not allowed';
  end if;

  if p_destiny = 'point' then
    v_die := 10;
  elsif p_destiny = 'none' then
    -- Se descartan los valores 250-255 para que las diez caras sean igual de probables.
    loop
      v_byte := get_byte(uuid_send(gen_random_uuid()), 0);
      exit when v_byte < 250;
    end loop;
    v_die := v_byte % 10 + 1;
  elsif p_destiny <> 'feat' then
    raise exception 'unknown destiny';
  end if;

  if p_replaces is not null then
    if not exists (select 1 from public.rolls where id = p_replaces and adventure_id = p_adventure_id and turn = p_turn) then
      raise exception 'not allowed';
    end if;
    perform public.void_roll(p_replaces);
  end if;

  insert into public.rolls (adventure_id, turn, die, data, justification)
  values (p_adventure_id, p_turn, v_die, p_data, p_justification)
  returning id into v_id;

  if p_destiny <> 'none' then
    if p_character_id is null then
      raise exception 'only characters have destiny points';
    end if;
    insert into public.resource_entries (adventure_id, character_id, turn, resource, amount, note, roll_id)
    values (p_adventure_id, p_character_id, p_turn, 'destiny_points', 1,
            case p_destiny when 'feat' then 'Proeza en una tirada' else 'Dado asegurado en una tirada' end, v_id);
  end if;

  return v_id;
end;
$$;

revoke execute on function public.void_roll(bigint) from public, anon;
revoke execute on function public.make_roll(int, int, jsonb, text, text, uuid, bigint) from public, anon;
grant execute on function public.void_roll(bigint) to authenticated;
grant execute on function public.make_roll(int, int, jsonb, text, text, uuid, bigint) to authenticated;
