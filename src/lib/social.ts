import { supabase, unwrap } from './supabase';
import { getRoutine, uid, type AiRoutine } from './api';
import { equipmentOf } from './equipment';
import { mainMetric, summarize, segmentsOf, weeks, type LogRow, type SessionRow } from './stats';
import type { Exercise, RoutineWithBlocks } from './types';

/** Página pública (GitHub Pages) que abre la app con el link; si no la tenés, explica cómo instalarla. */
export const SHARE_BASE = 'https://lucaschas.github.io/Forja/r/';

const MIGRATION = 'Falta aplicar la migración de v2.0 en Supabase (supabase/migrations/20261217000000_v20.sql).';
function friendly(e: { message: string } | null): Error | null {
  if (!e) return null;
  if (/routine_shares|coach_|routine_assignments|get_shared_routine|join_coach|my_coach_links|respond_assignment|schema cache|does not exist/i.test(e.message)) {
    return /Código|propio código|No sos entrenador/.test(e.message) ? new Error(e.message) : new Error(MIGRATION);
  }
  return new Error(e.message);
}

/** Copia de una rutina sin ids ni datos personales: bloques, ejercicios, esquemas, notas y superseries. */
export function routineSnapshot(r: RoutineWithBlocks): AiRoutine {
  return {
    name: r.name,
    blocks: r.routine_blocks.map((b) => ({
      kind: b.kind,
      name: b.name,
      exercises: b.block_exercises.map((be) => ({
        name: be.exercise.name,
        sets: be.reps.length,
        scheme: be.scheme,
        notes: be.notes ?? undefined,
        equipment: equipmentOf(be.exercise, b.kind),
        superset: !!be.superset_next,
        confidence: 1,
      })),
    })),
  };
}

// Compartir por link ------------------------------------------------------------------------
export async function shareRoutine(routineId: string): Promise<string> {
  const r = await getRoutine(routineId);
  const { data, error } = await supabase.from('routine_shares').insert({ routine_id: routineId, snapshot: routineSnapshot(r) })
    .select('token').single();
  if (error) throw friendly(error);
  return `${SHARE_BASE}?t=${data.token}`;
}

export type SharedRoutine = { snapshot: AiRoutine; owner: string; created_at: string };

export async function getSharedRoutine(token: string): Promise<SharedRoutine | null> {
  const { data, error } = await supabase.rpc('get_shared_routine', { p_token: token });
  if (error) throw friendly(error);
  return (data as SharedRoutine | null) ?? null;
}

// Entrenador y alumnos -------------------------------------------------------------------------
export type CoachLink = { role: 'coach' | 'student'; id: string; name: string; since: string };

/** Tu código de entrenador (se crea la primera vez). */
export async function getCoachCode(): Promise<string> {
  const me = await uid();
  const cur = await supabase.from('coach_codes').select('code').eq('coach_id', me).maybeSingle();
  if (cur.error) throw friendly(cur.error);
  if (cur.data) return cur.data.code;
  const { data, error } = await supabase.from('coach_codes').insert({}).select('code').single();
  if (error) throw friendly(error);
  return data.code;
}

export async function joinCoach(code: string): Promise<{ name: string }> {
  const { data, error } = await supabase.rpc('join_coach', { p_code: code });
  if (error) throw friendly(error);
  return data as { name: string };
}

export async function myLinks(): Promise<CoachLink[]> {
  const { data, error } = await supabase.rpc('my_coach_links');
  if (error) throw friendly(error);
  return (data as CoachLink[]) ?? [];
}

/** Corta el vínculo (lo puede hacer cualquiera de los dos). */
export async function unlink(link: CoachLink) {
  const me = await uid();
  const [coach, student] = link.role === 'coach' ? [link.id, me] : [me, link.id];
  unwrap(await supabase.from('coach_links').delete().eq('coach_id', coach).eq('student_id', student));
}

export type StudentOverview = {
  name: string;
  activeRoutine: string | null;
  weeks: ReturnType<typeof weeks>;
  lastSession: string | null;
  exercises: { exercise: Exercise; sessions: number; metric: ReturnType<typeof mainMetric>; values: number[] }[];
};

/** Progreso de un alumno (últimas 12 semanas), con los mismos cálculos que tu pestaña Progreso. */
export async function studentOverview(studentId: string): Promise<StudentOverview> {
  const since = new Date(Date.now() - 84 * 86400_000).toISOString();
  const { data, error } = await supabase.rpc('coach_student_data', { p_student: studentId, p_since: since });
  if (error) throw friendly(error);
  const d = data as { name: string | null; active_routine: string | null; exercises: Exercise[]; sessions: SessionRow[]; logs: LogRow[] };
  const logs = d.logs.map((l) => ({ ...l, weight_kg: l.weight_kg == null ? null : Number(l.weight_kg) }));
  const sessionMap = new Map(d.sessions.map((s) => [s.id, s]));
  const volumeBySession = new Map<string, number>();
  const byExercise = new Map<string, LogRow[]>();
  for (const l of logs) {
    volumeBySession.set(l.session_id, (volumeBySession.get(l.session_id) ?? 0) + segmentsOf(l).reduce((a, x) => a + x.kg * x.reps, 0));
    (byExercise.get(l.exercise_id) ?? byExercise.set(l.exercise_id, []).get(l.exercise_id)!).push(l);
  }
  const exercises = d.exercises.flatMap((e) => {
    const rows = byExercise.get(e.id);
    if (!rows?.length) return [];
    const ss = summarize(rows, sessionMap);
    const metric = mainMetric(ss);
    return [{ exercise: e, sessions: ss.length, metric, values: ss.map((x) => x[metric]) }];
  }).sort((a, b) => b.sessions - a.sessions);
  return {
    name: d.name ?? 'Alumno',
    activeRoutine: d.active_routine,
    weeks: weeks(d.sessions, volumeBySession, 8),
    lastSession: d.sessions.at(-1)?.started_at ?? null,
    exercises,
  };
}

// Planes asignados ---------------------------------------------------------------------------
export type Assignment = { id: string; coach_id: string; student_id: string; snapshot: AiRoutine; message: string | null; status: string; created_at: string };

export async function sendAssignment(studentId: string, routineId: string, message?: string) {
  const r = await getRoutine(routineId);
  const { error } = await supabase.from('routine_assignments')
    .insert({ student_id: studentId, snapshot: routineSnapshot(r), message: message?.trim() || null });
  if (error) throw friendly(error);
}

/** Planes que te mandó tu entrenador y todavía no respondiste. */
export async function pendingAssignments(): Promise<Assignment[]> {
  const me = await uid();
  const { data, error } = await supabase.from('routine_assignments').select('*').eq('student_id', me).eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) {
    // Sin la migración de v2.0 simplemente no hay planes: no se muestra error en el inicio.
    if (friendly(error)?.message === MIGRATION) return [];
    throw friendly(error);
  }
  return (data ?? []) as Assignment[];
}

export async function respondAssignment(id: string, status: 'accepted' | 'dismissed') {
  const { error } = await supabase.rpc('respond_assignment', { p_id: id, p_status: status });
  if (error) throw friendly(error);
}

// Cuenta -----------------------------------------------------------------------------------
/** Borra la cuenta y todos los datos. Pide la contraseña de nuevo antes. */
export async function deleteAccount(password: string) {
  const { data: s } = await supabase.auth.getSession();
  const email = s.session?.user.email;
  if (!email) throw new Error('Sesión vencida. Volvé a iniciar sesión.');
  const check = await supabase.auth.signInWithPassword({ email, password });
  if (check.error) throw new Error('La contraseña no es correcta.');
  const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'ELIMINAR' } });
  if (error) {
    let detail = error.message;
    try { detail = (await (error as { context?: Response }).context?.json())?.error ?? detail; } catch { /* sigue */ }
    if (/not found|404/i.test(detail)) detail = 'Falta publicar la función delete-account en Supabase.';
    throw new Error(detail);
  }
  globalThis.localStorage?.removeItem('forja.outbox');
  await supabase.auth.signOut();
}
