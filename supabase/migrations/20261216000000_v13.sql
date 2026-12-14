-- FORJA v1.3 · Progreso y cuerpo
-- Peso corporal y medidas, fotos de progreso privadas y grupo muscular de cada ejercicio.

-- Peso y medidas: una fila por día (si se carga dos veces el mismo día, se actualiza).
create table if not exists public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5, 2) check (weight_kg between 20 and 400),
  body_fat numeric(4, 1) check (body_fat between 2 and 70),
  waist_cm numeric(5, 1) check (waist_cm between 30 and 250),
  chest_cm numeric(5, 1) check (chest_cm between 40 and 250),
  arm_cm numeric(5, 1) check (arm_cm between 10 and 100),
  hips_cm numeric(5, 1) check (hips_cm between 40 and 250),
  thigh_cm numeric(5, 1) check (thigh_cm between 20 and 150),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, measured_on)
);
alter table public.body_metrics enable row level security;
drop policy if exists "propio: todo" on public.body_metrics;
create policy "propio: todo" on public.body_metrics for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Fotos de progreso: el archivo va al bucket privado progress-photos/{uid}/...
create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  taken_on date not null default current_date,
  pose text not null default 'front' check (pose in ('front', 'side', 'back')),
  path text not null,
  created_at timestamptz not null default now()
);
create index if not exists progress_photos_user_idx on public.progress_photos (user_id, taken_on desc);
alter table public.progress_photos enable row level security;
drop policy if exists "propio: todo" on public.progress_photos;
create policy "propio: todo" on public.progress_photos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

drop policy if exists "fotos propias: leer" on storage.objects;
drop policy if exists "fotos propias: subir" on storage.objects;
drop policy if exists "fotos propias: borrar" on storage.objects;
create policy "fotos propias: leer" on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos propias: subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos propias: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Grupo muscular de cada ejercicio (si falta, la app lo deduce del nombre).
alter table public.exercises add column if not exists muscle_group text
  check (muscle_group in ('chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core', 'cardio', 'other'));
