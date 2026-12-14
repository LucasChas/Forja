-- FORJA v2.0 · Compartir rutinas y modo entrenador
-- Todo el acceso entre cuentas pasa por funciones que verifican el vínculo: las tablas de
-- entrenamientos siguen siendo privadas de cada usuario (sus políticas no cambian).

-- Compartir rutina por link -------------------------------------------------------------
-- snapshot: copia de la rutina al momento de compartir (bloques y ejercicios), sin datos personales.
create table if not exists public.routine_shares (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id uuid references public.routines (id) on delete set null,
  snapshot jsonb not null,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.routine_shares enable row level security;
drop policy if exists "propio: todo" on public.routine_shares;
create policy "propio: todo" on public.routine_shares for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Quien tiene el link (y una cuenta) puede ver la rutina compartida, nada más.
create or replace function public.get_shared_routine(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('snapshot', s.snapshot, 'owner', coalesce(p.display_name, 'Alguien'), 'created_at', s.created_at)
  from public.routine_shares s
  left join public.profiles p on p.id = s.user_id
  where s.token = p_token and not s.revoked;
$$;
revoke execute on function public.get_shared_routine(text) from public, anon;
grant execute on function public.get_shared_routine(text) to authenticated;

-- Modo entrenador -------------------------------------------------------------------------
-- El entrenador comparte su código; el alumno lo ingresa y así da permiso para ver su progreso.
create table if not exists public.coach_codes (
  coach_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  created_at timestamptz not null default now()
);
alter table public.coach_codes enable row level security;
drop policy if exists "propio: todo" on public.coach_codes;
create policy "propio: todo" on public.coach_codes for all to authenticated
  using ((select auth.uid()) = coach_id) with check ((select auth.uid()) = coach_id);

create table if not exists public.coach_links (
  coach_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (coach_id, student_id),
  check (coach_id <> student_id)
);
create index if not exists coach_links_student_idx on public.coach_links (student_id);
alter table public.coach_links enable row level security;
-- Cada uno ve sus vínculos y puede cortarlos. Se crean solo con join_coach().
drop policy if exists "vinculo: ver" on public.coach_links;
drop policy if exists "vinculo: cortar" on public.coach_links;
create policy "vinculo: ver" on public.coach_links for select to authenticated
  using ((select auth.uid()) in (coach_id, student_id));
create policy "vinculo: cortar" on public.coach_links for delete to authenticated
  using ((select auth.uid()) in (coach_id, student_id));

create or replace function public.join_coach(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach uuid;
  v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'No autenticado'; end if;
  select coach_id into v_coach from public.coach_codes where code = upper(trim(p_code));
  if v_coach is null then raise exception 'Código de entrenador inválido'; end if;
  if v_coach = v_me then raise exception 'Ese es tu propio código'; end if;
  insert into public.coach_links (coach_id, student_id) values (v_coach, v_me) on conflict do nothing;
  return jsonb_build_object('coach_id', v_coach,
    'name', coalesce((select display_name from public.profiles where id = v_coach), 'Tu entrenador'));
end;
$$;
revoke execute on function public.join_coach(text) from public, anon;
grant execute on function public.join_coach(text) to authenticated;

-- Mis vínculos con el nombre de la otra persona (los perfiles ajenos no se pueden leer directo).
create or replace function public.my_coach_links()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'role', case when l.coach_id = (select auth.uid()) then 'student' else 'coach' end,
    'id', case when l.coach_id = (select auth.uid()) then l.student_id else l.coach_id end,
    'name', coalesce(p.display_name, 'Sin nombre'),
    'since', l.created_at
  ) order by l.created_at), '[]'::jsonb)
  from public.coach_links l
  join public.profiles p on p.id = case when l.coach_id = (select auth.uid()) then l.student_id else l.coach_id end
  where (select auth.uid()) in (l.coach_id, l.student_id);
$$;
revoke execute on function public.my_coach_links() from public, anon;
grant execute on function public.my_coach_links() to authenticated;

-- Datos de entrenamiento de un alumno, solo para su entrenador vinculado.
create or replace function public.coach_student_data(p_student uuid, p_since timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.coach_links where coach_id = (select auth.uid()) and student_id = p_student) then
    raise exception 'No sos entrenador de esta persona';
  end if;
  return jsonb_build_object(
    'name', (select display_name from public.profiles where id = p_student),
    'exercises', (select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb) from public.exercises e where e.user_id = p_student),
    'sessions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'started_at', s.started_at, 'finished_at', s.finished_at,
        'block_id', s.block_id, 'notes', s.notes) order by s.started_at), '[]'::jsonb)
      from public.workout_sessions s where s.user_id = p_student and s.finished_at is not null and s.started_at >= p_since),
    'logs', (select coalesce(jsonb_agg(to_jsonb(l) order by l.created_at), '[]'::jsonb)
      from public.set_logs l join public.workout_sessions s on s.id = l.session_id
      where l.user_id = p_student and l.done and s.finished_at is not null and s.started_at >= p_since),
    'active_routine', (select r.name from public.routines r where r.user_id = p_student and r.is_active limit 1)
  );
end;
$$;
revoke execute on function public.coach_student_data(uuid, timestamptz) from public, anon;
grant execute on function public.coach_student_data(uuid, timestamptz) to authenticated;

-- Planes que el entrenador le manda al alumno (copia de una rutina; el alumno decide si la guarda).
create table if not exists public.routine_assignments (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  snapshot jsonb not null,
  message text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists routine_assignments_student_idx on public.routine_assignments (student_id, status);
alter table public.routine_assignments enable row level security;
drop policy if exists "asignacion: ver" on public.routine_assignments;
drop policy if exists "asignacion: enviar" on public.routine_assignments;
drop policy if exists "asignacion: borrar" on public.routine_assignments;
create policy "asignacion: ver" on public.routine_assignments for select to authenticated
  using ((select auth.uid()) in (coach_id, student_id));
create policy "asignacion: enviar" on public.routine_assignments for insert to authenticated
  with check (coach_id = (select auth.uid())
    and exists (select 1 from public.coach_links l where l.coach_id = (select auth.uid()) and l.student_id = routine_assignments.student_id));
create policy "asignacion: borrar" on public.routine_assignments for delete to authenticated
  using (coach_id = (select auth.uid()));

-- El alumno solo cambia el estado (aceptar o descartar), nada más.
create or replace function public.respond_assignment(p_id uuid, p_status text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.routine_assignments set status = p_status
  where id = p_id and student_id = (select auth.uid()) and p_status in ('accepted', 'dismissed');
$$;
revoke execute on function public.respond_assignment(uuid, text) from public, anon;
grant execute on function public.respond_assignment(uuid, text) to authenticated;
