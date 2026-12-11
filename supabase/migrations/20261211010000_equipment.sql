-- Tipo de carga de cada ejercicio y desglose del peso de las series con barra o discos.
alter table public.exercises
  add column if not exists equipment text
    check (equipment in ('barbell', 'plate_loaded', 'dumbbell', 'machine', 'bodyweight')),
  add column if not exists bar_weight_kg numeric(6, 2);

-- weight_kg sigue siendo el total levantado; side_kg y base_kg guardan cómo se armó.
alter table public.set_logs
  add column if not exists side_kg numeric(6, 2),
  add column if not exists base_kg numeric(6, 2);
