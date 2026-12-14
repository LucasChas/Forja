-- Series compuestas (drop set / rest-pause): una misma serie con varios tramos,
-- cada uno con sus repeticiones y su peso. Ej.: 6 reps con 60 kg + 15 reps con 40 kg.
-- reps guarda la suma y weight_kg el tramo más pesado, así el progreso viejo sigue andando.
alter table public.set_logs add column if not exists parts jsonb;

comment on column public.set_logs.parts is
  'Tramos de una serie compuesta: [{"reps":6,"kg":60,"side":20,"target":6},{"reps":15,"kg":40,"side":10,"target":15}]';
