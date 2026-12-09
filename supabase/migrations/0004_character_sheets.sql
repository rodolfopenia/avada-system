-- Fichas importadas del foro. Solo el admin puede crearlas y corregirlas.
-- La ficha tiene datos personales (multicuentas): la ven su dueño y el admin.

create table public.character_sheets (
  character_id uuid primary key references public.characters (id) on delete cascade,
  data jsonb not null,          -- datos ya leídos y validados
  source text not null,         -- código original pegado desde el foro
  updated_at timestamptz not null default now()
);

alter table public.character_sheets enable row level security;
revoke all on public.character_sheets from anon, authenticated;
grant select, insert, update on public.character_sheets to authenticated;
grant insert, update on public.characters to authenticated;  -- RLS lo limita al admin

create policy "read own sheet or admin" on public.character_sheets
  for select to authenticated
  using (
    (select public.is_admin())
    or character_id in (select id from public.characters where user_id = (select auth.uid()))
  );
create policy "admin writes sheets" on public.character_sheets
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates sheets" on public.character_sheets
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admin reads characters" on public.characters
  for select to authenticated using ((select public.is_admin()));
create policy "admin creates characters" on public.characters
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates characters" on public.characters
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Para elegir de qué jugador es cada personaje.
create policy "admin reads profiles" on public.profiles
  for select to authenticated using ((select public.is_admin()));

-- Guarda personaje y ficha a la vez. Se ejecuta con los permisos de quien llama,
-- así que las reglas anteriores siguen aplicando.
create function public.save_character_sheet(
  p_user_id uuid, p_name text, p_avatar_url text, p_data jsonb, p_source text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.characters (user_id, name, avatar_url)
  values (p_user_id, trim(p_name), nullif(trim(p_avatar_url), ''))
  on conflict (name) do update set user_id = excluded.user_id, avatar_url = excluded.avatar_url
  returning id into v_id;

  insert into public.character_sheets (character_id, data, source)
  values (v_id, p_data, p_source)
  on conflict (character_id) do update
    set data = excluded.data, source = excluded.source, updated_at = now();

  return v_id;
end;
$$;

revoke execute on function public.save_character_sheet(uuid, text, text, jsonb, text) from public, anon;
grant execute on function public.save_character_sheet(uuid, text, text, jsonb, text) to authenticated;
