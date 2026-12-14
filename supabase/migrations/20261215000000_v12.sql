-- v1.2 — Entrenamiento inteligente
-- RIR: repeticiones en reserva al terminar la serie (0 = al fallo). Opcional.
alter table public.set_logs add column if not exists rir smallint check (rir between 0 and 10);

-- Superserie: el ejercicio se hace alternado con el SIGUIENTE del bloque, con un solo descanso.
alter table public.block_exercises add column if not exists superset_next boolean not null default false;
