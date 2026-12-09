-- Aplicar el daño de un ataque que el master ya revisó.
-- Los gastos quedan ligados a la tirada: si se anula, se deshacen solos.

create function public.apply_attack(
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
  if r.voided or r.data->>'kind' is distinct from 'attack' or r.data ? 'applied' then
    raise exception 'nothing to apply';
  end if;

  for item in select * from jsonb_array_elements(p_results) loop
    -- El daño a un PNJ no es un gasto: se calcula a partir de las propias tiradas.
    if item->>'key' like 'pc:%' then
      v_character := substr(item->>'key', 4)::uuid;
      insert into public.resource_entries (adventure_id, character_id, turn, resource, amount, note, roll_id)
      select r.adventure_id, v_character, r.turn, v.resource, v.amount, 'Daño de combate', r.id
      from (values ('stamina', (item->>'pa')::int), ('wounds', (item->>'wounds')::int)) as v (resource, amount)
      where v.amount > 0;
    end if;
  end loop;

  update public.rolls set data = data || jsonb_build_object('applied', p_results) where id = p_id;
end;
$$;

revoke execute on function public.apply_attack(bigint, jsonb) from public, anon;
grant execute on function public.apply_attack(bigint, jsonb) to authenticated;
