-- Modificadores de los escenarios, efectos que pasan de turno, y anotaciones
-- sin dado (tirada "ninguna" y descanso).

-- [{ "label": "Frío", "value": -2, "applies": "Atletismo" }]
alter table public.scenarios
  add column modifiers jsonb not null default '[]'
  check (jsonb_typeof(modifiers) = 'array' and pg_column_size(modifiers) < 4000);

-- Efectos ----------------------------------------------------------------------

create table public.effects (
  id bigint generated always as identity primary key,
  adventure_id int not null,
  turn int not null,                       -- turno en el que se anotó
  target_key text not null check (target_key ~ '^(pc|npc):[0-9a-f-]+$'),
  label text not null check (length(label) between 1 and 150),
  value int not null check (value between -20 and 20),
  applies text not null check (length(applies) between 1 and 60),  -- all, attack, defense, initiative o una habilidad
  starts int not null,                     -- primer turno en el que cuenta
  ends int,                                -- último; vacío: hasta que el master lo quite
  roll_id bigint references public.rolls (id) on delete cascade,
  created_at timestamptz not null default now(),
  foreign key (adventure_id, turn) references public.turns (adventure_id, number) on delete cascade
);

create index on public.effects (adventure_id);

alter table public.effects enable row level security;
revoke all on public.effects from anon, authenticated;
grant select, insert, update (ends), delete on public.effects to authenticated;

create policy "master reads effects" on public.effects
  for select to authenticated using (public.is_master(adventure_id));
create policy "master adds effects" on public.effects
  for insert to authenticated
  with check (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn));
-- Un efecto de un turno anterior se puede dar por terminado más tarde.
create policy "master ends effects" on public.effects
  for update to authenticated
  using (public.is_master(adventure_id)) with check (public.is_master(adventure_id));
create policy "master deletes effects" on public.effects
  for delete to authenticated
  using (public.is_master(adventure_id) and public.turn_is_open(adventure_id, turn));

-- Daño y recuperación ------------------------------------------------------------

-- Ahora sirve para cualquier anotación: ataque, tirada simple o descanso.
-- Un valor negativo recupera Aguante o cura Heridas.
create or replace function public.apply_attack(
  p_id bigint,
  p_results jsonb   -- [{ "key": "pc:<uuid>" o "npc:<id>", "name": "...", "pa": 5, "wounds": 1 }]
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.rolls;
  item jsonb;
  v_character uuid;
begin
  select * into r from public.rolls where id = p_id for update;
  if r.id is null or not public.is_master(r.adventure_id) or not public.turn_is_open(r.adventure_id, r.turn) then
    raise exception 'not allowed';
  end if;
  if r.voided or coalesce(r.data->>'kind', '') not in ('attack', 'skill', 'rest') or r.data ? 'applied' then
    raise exception 'nothing to apply';
  end if;

  for item in select * from jsonb_array_elements(p_results) loop
    -- El daño a un PNJ no es un gasto: se calcula a partir de las propias tiradas.
    if item->>'key' like 'pc:%' then
      v_character := substr(item->>'key', 4)::uuid;
      insert into public.resource_entries (adventure_id, character_id, turn, resource, amount, note, roll_id)
      select r.adventure_id, v_character, r.turn, v.resource, v.amount,
             case r.data->>'kind' when 'attack' then 'Daño de combate' when 'rest' then 'Descanso' else 'Consecuencia de una tirada' end,
             r.id
      from (values ('stamina', (item->>'pa')::int), ('wounds', (item->>'wounds')::int)) as v (resource, amount)
      where v.amount <> 0;
    end if;
  end loop;

  update public.rolls set data = data || jsonb_build_object('applied', p_results) where id = p_id;
end;
$$;

-- Anotación sin dado. El descanso trae además lo que recupera cada uno.
create function public.add_record(
  p_adventure_id int,
  p_turn int,
  p_data jsonb,
  p_justification text default '',
  p_results jsonb default null
)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  if not public.is_master(p_adventure_id) or not public.turn_is_open(p_adventure_id, p_turn) then
    raise exception 'not allowed';
  end if;
  if coalesce(p_data->>'kind', '') not in ('note', 'rest') then
    raise exception 'unknown record';
  end if;

  insert into public.rolls (adventure_id, turn, data, justification)
  values (p_adventure_id, p_turn, p_data - 'applied', p_justification)
  returning id into v_id;

  if p_results is not null then
    perform public.apply_attack(v_id, p_results);
  end if;
  return v_id;
end;
$$;

revoke execute on function public.add_record(int, int, jsonb, text, jsonb) from public, anon;
grant execute on function public.add_record(int, int, jsonb, text, jsonb) to authenticated;
