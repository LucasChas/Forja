// Historial: lista de entrenamientos, detalle de cada uno y corrección de series ya guardadas.
import { supabase } from './supabase';
import { dropSession, setLocalOpen } from './outbox';
import { segmentsOf } from './stats';
import type { Exercise, SetLog, SetPart } from './types';

function unwrap<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export type SessionListItem = {
  id: string; started_at: string; finished_at: string | null; notes: string | null; block_id: string | null;
  block: { name: string } | null; routine: { name: string } | null;
};

export async function listSessions(limit = 200): Promise<SessionListItem[]> {
  return unwrap(await supabase.from('workout_sessions')
    .select('id, started_at, finished_at, notes, block_id, block:routine_blocks(name), routine:routines(name)')
    .order('started_at', { ascending: false }).limit(limit)) as unknown as SessionListItem[];
}

export type DetailSet = SetLog & { exercise: Pick<Exercise, 'id' | 'name' | 'equipment' | 'muscle_group'> | null };

export type ExerciseInSession = {
  exerciseId: string;
  name: string;
  sets: DetailSet[];
  volume: number;
  bestKg: number;
  totalReps: number;
  /** La misma métrica en el entrenamiento anterior de ese bloque (null si no lo hizo). */
  previous: { bestKg: number; totalReps: number; volume: number } | null;
};

export type SessionDetail = {
  id: string; started_at: string; finished_at: string | null; notes: string | null; block_id: string | null;
  blockName: string; routineName: string | null;
  durationMin: number | null;
  exercises: ExerciseInSession[];
  sets: number; volume: number;
  previous: { id: string; started_at: string; volume: number; sets: number } | null;
};

type SessionHead = {
  id: string; started_at: string; finished_at: string | null; notes: string | null; block_id: string | null;
  block: { name: string; block_exercises: { id: string; position: number }[] } | null; routine: { name: string } | null;
};

const SET_SELECT = '*, exercise:exercises(id, name, equipment, muscle_group)';

const setVolume = (s: Pick<SetLog, 'reps' | 'weight_kg' | 'parts'>) => segmentsOf(s).reduce((a, x) => a + x.kg * x.reps, 0);
const setBest = (s: Pick<SetLog, 'reps' | 'weight_kg' | 'parts'>) => Math.max(0, ...segmentsOf(s).map((x) => x.kg));

function summarizeSets(list: Pick<SetLog, 'reps' | 'weight_kg' | 'parts'>[]) {
  return {
    volume: list.reduce((a, s) => a + setVolume(s), 0),
    bestKg: Math.max(0, ...list.map(setBest)),
    totalReps: list.reduce((a, s) => a + (s.reps ?? 0), 0),
  };
}

export async function getSessionDetail(id: string): Promise<SessionDetail> {
  const head = unwrap(await supabase.from('workout_sessions')
    .select('id, started_at, finished_at, notes, block_id, block:routine_blocks(name, block_exercises(id, position)), routine:routines(name)')
    .eq('id', id).single()) as unknown as SessionHead;
  const rows = unwrap(await supabase.from('set_logs').select(SET_SELECT).eq('session_id', id).eq('done', true)) as DetailSet[];

  // Entrenamiento anterior del mismo bloque, para comparar.
  let prevHead: { id: string; started_at: string } | null = null;
  let prevRows: SetLog[] = [];
  if (head.block_id) {
    const p = unwrap(await supabase.from('workout_sessions').select('id, started_at')
      .eq('block_id', head.block_id).not('finished_at', 'is', null).lt('started_at', head.started_at)
      .order('started_at', { ascending: false }).limit(1)) as { id: string; started_at: string }[];
    prevHead = p[0] ?? null;
    if (prevHead) prevRows = unwrap(await supabase.from('set_logs').select('*').eq('session_id', prevHead.id).eq('done', true)) as SetLog[];
  }

  // Orden: el de la rutina; lo que no está en la rutina, por hora.
  const position = new Map((head.block?.block_exercises ?? []).map((b) => [b.id, b.position]));
  const order = (s: DetailSet) => (s.block_exercise_id != null && position.has(s.block_exercise_id) ? position.get(s.block_exercise_id)! : 1000);
  const sorted = [...rows].sort((a, b) => order(a) - order(b) || a.created_at.localeCompare(b.created_at) || a.set_number - b.set_number);

  const byExercise = new Map<string, DetailSet[]>();
  for (const s of sorted) (byExercise.get(s.exercise_id) ?? byExercise.set(s.exercise_id, []).get(s.exercise_id)!).push(s);

  const exercises: ExerciseInSession[] = [...byExercise.entries()].map(([exerciseId, sets]) => {
    sets.sort((a, b) => a.set_number - b.set_number);
    const before = prevRows.filter((r) => r.exercise_id === exerciseId);
    return {
      exerciseId, name: sets[0].exercise?.name ?? 'Ejercicio', sets,
      ...summarizeSets(sets),
      previous: before.length ? summarizeSets(before) : null,
    };
  });

  const total = summarizeSets(rows);
  return {
    id: head.id, started_at: head.started_at, finished_at: head.finished_at, notes: head.notes, block_id: head.block_id,
    blockName: head.block?.name ?? 'Entrenamiento', routineName: head.routine?.name ?? null,
    durationMin: head.finished_at ? Math.round((Date.parse(head.finished_at) - Date.parse(head.started_at)) / 60000) : null,
    exercises, sets: rows.length, volume: total.volume,
    previous: prevHead ? { ...prevHead, volume: summarizeSets(prevRows).volume, sets: prevRows.length } : null,
  };
}

/** Corrige una serie ya guardada. weightKg es el total; con barra o discos se recalcula el peso por lado. */
export async function updateSetLog(set: SetLog, change: { reps: number | null; weightKg: number | null; parts?: SetPart[] | null }) {
  const row: Record<string, unknown> = { reps: change.reps, weight_kg: change.weightKg };
  if (set.side_kg != null && change.weightKg != null) {
    const base = Number(set.base_kg ?? 0);
    row.side_kg = Math.max(0, Math.round(((change.weightKg - base) / 2) * 100) / 100);
  }
  if (change.parts !== undefined) row.parts = change.parts;
  unwrap(await supabase.from('set_logs').update(row).eq('id', set.id));
}

export async function deleteSetLog(id: string) {
  unwrap(await supabase.from('set_logs').delete().eq('id', id));
}

/** Borra el entrenamiento y todas sus series. */
export async function deleteSession(id: string, blockId: string | null) {
  dropSession(id);
  if (blockId) setLocalOpen(blockId, null);
  unwrap(await supabase.from('workout_sessions').delete().eq('id', id));
}

/** Una sesión que quedó abierta se da por terminada a la hora de su última serie. */
export async function closeSession(id: string, lastSetAt: string | null, startedAt: string) {
  unwrap(await supabase.from('workout_sessions').update({ finished_at: lastSetAt ?? startedAt }).eq('id', id));
}

/** Una sesión abierta se puede retomar en las primeras 12 horas (igual que en la pantalla de entrenamiento). */
export const canResume = (startedAt: string) => Date.now() - Date.parse(startedAt) < 12 * 3600_000;
