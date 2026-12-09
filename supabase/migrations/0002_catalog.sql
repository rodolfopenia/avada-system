-- Catálogo base del sistema de rol. Aquí solo va la ESTRUCTURA: el contenido
-- se genera con scripts/build-seed.mjs y no se sube al repositorio.

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Atributos y habilidades -------------------------------------------------

create table public.attributes (
  id int generated always as identity primary key,
  name text not null unique,
  sort_order int not null
);

create table public.skills (
  id int generated always as identity primary key,
  attribute_id int not null references public.attributes (id),
  name text not null unique,
  sheet_name text,                       -- nombre alternativo en la ficha del foro
  allows_multiple boolean not null default false,
  feat_description text,                 -- Proeza de esta habilidad
  sort_order int not null
);

create table public.skill_levels (
  level int primary key,
  name text not null,
  bonus int not null
);

-- Magia --------------------------------------------------------------------

create table public.arcana_tiers (
  tier text primary key check (tier in ('domestic', 'basic', 'intermediate', 'advanced', 'legendary')),
  price int,
  required_level int,
  sort_order int not null
);

create table public.arcana (
  id text primary key,                   -- identificador estable que viene de los datos
  type text not null check (type in ('spell', 'potion', 'ritual', 'item')),
  tier text not null references public.arcana_tiers (tier),
  name text not null,
  categories text[] not null default '{}',
  requirements text[] not null default '{}',
  description text not null,
  is_invented boolean not null default false,
  author_name text,                      -- personaje que lo inventó
  author_url text
);

create table public.specializations (
  id int generated always as identity primary key,
  name text not null unique
);

create table public.specialization_levels (
  specialization_id int not null references public.specializations (id) on delete cascade,
  level int not null,
  description text not null,
  primary key (specialization_id, level)
);

-- Trasfondos y ventajas ----------------------------------------------------

create table public.background_types (
  id int generated always as identity primary key,
  name text not null unique,
  description text not null
);

create table public.background_levels (
  background_type_id int not null references public.background_types (id) on delete cascade,
  level int not null,
  description text not null,
  primary key (background_type_id, level)
);

create table public.background_categories (
  id int generated always as identity primary key,
  kind text not null check (kind in ('knowledge', 'social')),
  group_name text not null,
  name text not null,
  unique (kind, group_name, name)
);

create table public.advantages (
  id int generated always as identity primary key,
  name text not null unique,
  description text not null
);

create table public.advantage_levels (
  advantage_id int not null references public.advantages (id) on delete cascade,
  level int not null,
  name text not null,
  description text not null,
  primary key (advantage_id, level)
);

-- Canjes -------------------------------------------------------------------

create table public.talents (
  id int generated always as identity primary key,
  group_name text not null,
  name text not null unique,
  price int not null,
  legendary_points int not null default 0,
  requirements text[] not null default '{}',
  allows_multiple boolean not null default false,
  description text not null default '',
  sort_order int not null
);

-- Coste acumulado para llegar a cada nivel.
create table public.level_costs (
  category text not null,
  level int not null,
  total_cost int not null,
  primary key (category, level)
);

-- Combate y otras reglas ---------------------------------------------------

create table public.life_stages (
  name text primary key,
  stamina int not null,
  wound_threshold int not null,
  wounds int not null,
  attribute_limits text not null default '',
  sort_order int not null
);

-- Listas pequeñas (razas, armas, idiomas, sueldos...) en formato JSON.
create table public.rule_values (
  key text primary key,
  value jsonb not null
);

-- Texto de reglas tomado del foro.
create table public.rule_pages (
  slug text primary key,
  title text not null,
  content text not null,
  source_url text not null
);

-- Seguridad ----------------------------------------------------------------
-- Con sesión iniciada se puede LEER el catálogo. Desde la web nadie escribe.

do $$
declare
  t text;
begin
  foreach t in array array[
    'attributes', 'skills', 'skill_levels', 'arcana_tiers', 'arcana',
    'specializations', 'specialization_levels', 'background_types', 'background_levels',
    'background_categories', 'advantages', 'advantage_levels', 'talents',
    'level_costs', 'life_stages', 'rule_values', 'rule_pages'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    if t <> 'arcana' then
      execute format('create policy "read catalog" on public.%I for select to authenticated using (true)', t);
    end if;
  end loop;
end;
$$;

-- Los arcanos inventados son privados. Por ahora solo los ve el admin; cuando
-- existan los personajes, una migración añadirá al dueño de cada uno.
create policy "read official arcana" on public.arcana
  for select to authenticated
  using (not is_invented or (select public.is_admin()));
