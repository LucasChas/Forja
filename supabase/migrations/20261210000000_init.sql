-- FORJA · esquema inicial
-- Todas las tablas de usuario llevan user_id y RLS: cada persona solo ve y modifica lo suyo.

create extension if not exists pgcrypto;

-- Perfiles -------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  theme_preference text not null default 'system' check (theme_preference in ('system', 'light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Rutinas (mesociclos) -------------------------------------------------------
create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  source text not null default 'manual' check (source in ('manual', 'import')),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create index routines_user_idx on public.routines (user_id, created_at desc);
-- Una sola rutina activa por usuario
create unique index routines_one_active_idx on public.routines (user_id) where is_active;

-- Bloques: calentamiento/core y días ----------------------------------------
create table public.routine_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id uuid not null references public.routines (id) on delete cascade,
  kind text not null default 'day' check (kind in ('warmup', 'day')),
  name text not null,
  position int not null default 0
);
create index routine_blocks_routine_idx on public.routine_blocks (routine_id, position);

-- Catálogo de ejercicios del usuario (el video se reutiliza entre meses) ----
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  normalized_name text not null,
  youtube_video_id text,
  youtube_title text,
  video_locked boolean not null default false, -- true: lo eligió el usuario, no se reemplaza automáticamente
  created_at timestamptz not null default now(),
  unique (user_id, normalized_name)
);

-- Ejercicios dentro de un bloque --------------------------------------------
create table public.block_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  block_id uuid not null references public.routine_blocks (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position int not null default 0,
  scheme text not null,            -- texto original: "12-10-8-8", "4x10"
  reps int[] not null,             -- reps objetivo por serie: {12,10,8,8}
  notes text
);
create index block_exercises_block_idx on public.block_exercises (block_id, position);

-- Sesiones de entrenamiento --------------------------------------------------
create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id uuid references public.routines (id) on delete set null,
  block_id uuid references public.routine_blocks (id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  notes text
);
create index workout_sessions_user_idx on public.workout_sessions (user_id, started_at desc);

-- Series registradas ----------------------------------------------------------
create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  block_exercise_id uuid references public.block_exercises (id) on delete set null,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  set_number int not null,
  reps int,
  weight_kg numeric(6, 2),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (session_id, block_exercise_id, set_number)
);
create index set_logs_progress_idx on public.set_logs (user_id, exercise_id, created_at);

-- Importaciones con IA ------------------------------------------------------
create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  file_path text not null,
  mime_type text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'done', 'error', 'saved')),
  result jsonb,
  error text,
  created_at timestamptz not null default now()
);

-- Caché compartida de YouTube (solo la escriben las Edge Functions) ----------
create table public.youtube_cache (
  query text primary key,
  results jsonb not null,
  fetched_at timestamptz not null default now()
);

-- RLS -------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.routines enable row level security;
alter table public.routine_blocks enable row level security;
alter table public.exercises enable row level security;
alter table public.block_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.set_logs enable row level security;
alter table public.import_jobs enable row level security;
alter table public.youtube_cache enable row level security;

create policy "perfil propio: leer" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "perfil propio: editar" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['routines','routine_blocks','exercises','block_exercises','workout_sessions','set_logs','import_jobs']
  loop
    execute format('create policy "propio: todo" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

create policy "cache: leer" on public.youtube_cache for select to authenticated using (true);

-- Storage: bucket privado, cada usuario en su carpeta {uid}/ ------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('routine-files', 'routine-files', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create policy "archivos propios: leer" on storage.objects for select to authenticated
  using (bucket_id = 'routine-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "archivos propios: subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'routine-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "archivos propios: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'routine-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Activar una rutina desactivando la anterior en una sola operación -----------
create or replace function public.set_active_routine(p_routine_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.routines set is_active = false where user_id = (select auth.uid()) and is_active and id <> p_routine_id;
  update public.routines set is_active = true where id = p_routine_id and user_id = (select auth.uid());
$$;
