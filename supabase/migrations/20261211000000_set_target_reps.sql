-- Guarda en cada serie las reps que pedía la rutina, para comparar lo hecho contra el objetivo
-- aunque después se edite o se borre la rutina.
alter table public.set_logs add column if not exists target_reps int;

-- Completa las series ya registradas con el objetivo actual de la rutina.
update public.set_logs l
set target_reps = be.reps[l.set_number]
from public.block_exercises be
where l.block_exercise_id = be.id
  and l.target_reps is null
  and l.set_number between 1 and coalesce(array_length(be.reps, 1), 0);
