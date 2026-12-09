-- Crear misiones desde la web. Cualquier usuario puede ser quien la dirige (master).

alter table public.adventures
  add column master_id uuid default auth.uid() references public.profiles (id) on delete set null,
  add column is_trial boolean not null default false,               -- misión de prueba
  add column image_url text check (image_url like 'https://%' and length(image_url) <= 500),
  add column details jsonb not null default '{}',                   -- resto del formulario del foro
  add column created_at timestamptz not null default now(),
  add constraint adventures_title_length check (length(title) between 1 and 150),
  add constraint adventures_trial_only_missions check (not is_trial or kind = 'mission'),
  -- Tope de tamaño para que nadie llene la base de datos gratuita.
  add constraint adventures_details_size check (pg_column_size(details) < 40000);

create index on public.adventures (master_id);

-- master_id y status no se pueden enviar: los pone la base de datos.
grant insert (kind, title, starts_on, is_trial, image_url, details) on public.adventures to authenticated;

create policy "create own adventures" on public.adventures
  for insert to authenticated
  with check (master_id = (select auth.uid()));
