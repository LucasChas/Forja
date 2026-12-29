import { File } from 'expo-file-system';
import { supabase, unwrap } from './supabase';
import { parseScheme } from './reps';
import { normalizeName, decodeEntities } from './text';
import { muscleOf, type Muscle } from './muscles';
import { ensureAiConsent } from './aiConsent';
import {
  isBodyweight, mainMetric, records, segmentsOf, streak, summarize, weekStart, weeks,
  type ExerciseSession, type LogRow, type Metric, type PersonalRecord, type SessionRow, type Week,
} from './stats';
import type {
  Block, BlockKind, DraftRoutine, Exercise, Profile, Routine, RoutineWithBlocks, SetLog, SetPart, YoutubeVideo,
} from './types';

const ROUTINE_SELECT =
  '*, routine_blocks(*, block_exercises(*, exercise:exercises(*)))';

function sortRoutine(r: RoutineWithBlocks): RoutineWithBlocks {
  r.routine_blocks.sort((a, b) => a.position - b.position);
  r.routine_blocks.forEach((b) => b.block_exercises.sort((a, c) => a.position - c.position));
  return r;
}

export async function uid() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Sesión vencida. Volvé a iniciar sesión.');
  return id;
}

// Perfil ------------------------------------------------------------------------
export async function getProfile(): Promise<Profile> {
  const id = await uid();
  return unwrap(await supabase.from('profiles').select('*').eq('id', id).single());
}
export async function updateProfile(patch: Partial<Omit<Profile, 'id'>>) {
  const id = await uid();
  unwrap(await supabase.from('profiles').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id));
}

/** Resumen para la cabecera del perfil: entrenamientos terminados, rutinas y ejercicios del usuario. */
export async function getProfileStats() {
  const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
    const { count: n, error } = await q;
    if (error) throw error;
    return n ?? 0;
  };
  const [workouts, routines, exercises] = await Promise.all([
    count(supabase.from('workout_sessions').select('id', { count: 'exact', head: true }).not('finished_at', 'is', null)),
    count(supabase.from('routines').select('id', { count: 'exact', head: true })),
    count(supabase.from('exercises').select('id', { count: 'exact', head: true })),
  ]);
  return { workouts, routines, exercises };
}

// Rutinas -----------------------------------------------------------------------
export async function listRoutines(): Promise<Routine[]> {
  return unwrap(await supabase.from('routines').select('*').order('created_at', { ascending: false }));
}

export async function getRoutine(id: string): Promise<RoutineWithBlocks> {
  return sortRoutine(unwrap(await supabase.from('routines').select(ROUTINE_SELECT).eq('id', id).single()) as RoutineWithBlocks);
}

export async function getActiveRoutine(): Promise<RoutineWithBlocks | null> {
  const r = unwrap(await supabase.from('routines').select(ROUTINE_SELECT).eq('is_active', true).maybeSingle());
  return r ? sortRoutine(r as RoutineWithBlocks) : null;
}

export async function createRoutine(input: { name: string; source?: 'manual' | 'import'; activate?: boolean }) {
  const routine: Routine = unwrap(
    await supabase.from('routines').insert({ name: input.name, source: input.source ?? 'manual' }).select().single(),
  );
  if (input.activate) await setActiveRoutine(routine.id);
  return routine;
}

export async function renameRoutine(id: string, name: string) {
  unwrap(await supabase.from('routines').update({ name }).eq('id', id));
}

export async function setActiveRoutine(id: string) {
  unwrap(await supabase.rpc('set_active_routine', { p_routine_id: id }));
}

export async function deleteRoutine(id: string) {
  unwrap(await supabase.from('routines').delete().eq('id', id));
}

// Bloques -----------------------------------------------------------------------
export async function addBlock(routineId: string, kind: BlockKind, name: string, position: number): Promise<Block> {
  return unwrap(
    await supabase.from('routine_blocks').insert({ routine_id: routineId, kind, name, position }).select('*, block_exercises(*)').single(),
  );
}
export async function updateBlock(id: string, patch: { name?: string; kind?: BlockKind }) {
  unwrap(await supabase.from('routine_blocks').update(patch).eq('id', id));
}
export async function deleteBlock(id: string) {
  unwrap(await supabase.from('routine_blocks').delete().eq('id', id));
}

// Ejercicios --------------------------------------------------------------------
/** Busca el ejercicio en el catálogo del usuario o lo crea. */
export async function ensureExercise(name: string): Promise<Exercise> {
  const normalized = normalizeName(name);
  const existing = unwrap(await supabase.from('exercises').select('*').eq('normalized_name', normalized).maybeSingle());
  if (existing) return existing;
  return unwrap(await supabase.from('exercises').insert({ name: name.trim(), normalized_name: normalized }).select().single());
}

/** Todos los ejercicios del usuario, para elegir uno al cambiar en el momento. */
export async function listExercises(): Promise<Exercise[]> {
  return unwrap(await supabase.from('exercises').select('*').order('name'));
}

/** Marca o desmarca la superserie con el ejercicio siguiente del bloque. */
export async function setSuperset(blockExerciseId: string, on: boolean) {
  const { error } = await supabase.from('block_exercises').update({ superset_next: on }).eq('id', blockExerciseId);
  if (error && /superset_next/.test(error.message)) {
    throw new Error('Falta aplicar la migración de la v1.2 en Supabase (supabase/migrations/20261215000000_v12.sql).');
  }
  if (error) throw new Error(error.message);
}

/** Cambia el ejercicio de un lugar de la rutina (ej. la máquina ya no está): el historial del anterior se conserva. */
export async function replaceBlockExercise(blockExerciseId: string, exerciseId: string) {
  unwrap(await supabase.from('block_exercises').update({ exercise_id: exerciseId }).eq('id', blockExerciseId));
}

export async function saveBlockExercise(input: {
  id?: string; blockId: string; name: string; scheme: string; sets?: number; notes?: string; position: number;
}) {
  const exercise = await ensureExercise(input.name);
  const { reps } = parseScheme(input.scheme, input.sets);
  const row = {
    block_id: input.blockId, exercise_id: exercise.id, scheme: input.scheme.trim(), reps,
    notes: input.notes?.trim() || null, position: input.position,
  };
  if (input.id) {
    unwrap(await supabase.from('block_exercises').update(row).eq('id', input.id));
    return { ...exercise, blockExerciseId: input.id };
  }
  const created: { id: string } = unwrap(await supabase.from('block_exercises').insert(row).select('id').single());
  return { ...exercise, blockExerciseId: created.id };
}

export async function deleteBlockExercise(id: string) {
  unwrap(await supabase.from('block_exercises').delete().eq('id', id));
}

export async function moveBlockExercise(items: { id: string }[], from: number, to: number) {
  if (to < 0 || to >= items.length) return;
  const a = items[from], b = items[to];
  await Promise.all([
    supabase.from('block_exercises').update({ position: to }).eq('id', a.id),
    supabase.from('block_exercises').update({ position: from }).eq('id', b.id),
  ]);
}

// YouTube -----------------------------------------------------------------------
export async function searchYoutube(name: string): Promise<YoutubeVideo[]> {
  const { data, error } = await supabase.functions.invoke('youtube-search', { body: { name } });
  if (error) throw new Error('No se pudo buscar en YouTube: ' + error.message);
  return (data.results as YoutubeVideo[]).map((v) => ({ ...v, title: decodeEntities(v.title) }));
}

export async function setExerciseVideo(exerciseId: string, video: { videoId: string; title: string } | null, locked: boolean) {
  unwrap(await supabase.from('exercises').update({
    youtube_video_id: video?.videoId ?? null, youtube_title: video?.title ?? null, video_locked: locked,
  }).eq('id', exerciseId));
}

/** Asigna automáticamente el primer resultado a los ejercicios sin video (no toca los elegidos a mano). */
export async function autoAssignVideo(exercise: Exercise) {
  if (exercise.youtube_video_id || exercise.video_locked) return;
  const results = await searchYoutube(exercise.name);
  if (results[0]) await setExerciseVideo(exercise.id, results[0], false);
}

export function extractVideoId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/);
  return m ? m[1] : null;
}

// Importación con IA --------------------------------------------------------------
export async function uploadAndParse(file: { uri: string; name: string; mimeType: string }) {
  await ensureAiConsent(); // antes de subir el archivo
  const userId = await uid();
  const ext = ({ 'application/pdf': 'pdf', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' } as Record<string, string>)[file.mimeType] ?? 'jpg';
  const path = `${userId}/${Date.now()}.${ext}`;
  const bytes = await new File(file.uri).bytes();
  unwrap(await supabase.storage.from('routine-files').upload(path, bytes, { contentType: file.mimeType }));
  const job: { id: string } = unwrap(
    await supabase.from('import_jobs').insert({ file_path: path, mime_type: file.mimeType }).select('id').single(),
  );
  return { jobId: job.id, result: await parseJob(job.id) };
}

/** Lee (o vuelve a leer) un archivo ya subido. instructions: aclaraciones del usuario para la IA. */
export async function parseJob(jobId: string, instructions?: string): Promise<AiRoutine> {
  await ensureAiConsent();
  const { data, error } = await supabase.functions.invoke('parse-routine', { body: { job_id: jobId, instructions } });
  if (error) {
    let detail = error.message;
    try { detail = (await (error as any).context?.json())?.error ?? detail; } catch {}
    throw new Error(detail);
  }
  return data.result as AiRoutine;
}

/** Llama a una función de IA (parse-routine o ai-coach): siempre con el permiso del usuario. */
async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  await ensureAiConsent();
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    let detail = error.message;
    try { detail = (await (error as any).context?.json())?.error ?? detail; } catch {}
    if (/not found|404/i.test(detail) && fn === 'ai-coach') detail = 'Falta publicar la función ai-coach en Supabase (supabase functions deploy ai-coach).';
    throw new Error(detail);
  }
  return data as T;
}

/** Lee un plan pegado como texto (ej. el WhatsApp del entrenador). */
export async function parseText(text: string, instructions?: string): Promise<AiRoutine> {
  return (await invoke<{ result: AiRoutine }>('parse-routine', { text, instructions })).result;
}

export type GenerateParams = {
  goal: string; level: string; days: number; minutes: number; equipment: string; focus?: string; limits?: string; notes?: string;
};

/** La IA arma una rutina a medida. */
export async function generateRoutine(params: GenerateParams): Promise<AiRoutine> {
  return (await invoke<{ result: AiRoutine }>('ai-coach', { action: 'generate', params })).result;
}

/** De dónde salió un borrador: se usa para volver a pedírselo a la IA con indicaciones. */
export type AiSource = { kind: 'job'; jobId: string } | { kind: 'text'; text: string } | { kind: 'generate'; params: GenerateParams } | { kind: 'copy' };

export async function rereadSource(source: AiSource, instructions: string): Promise<AiRoutine> {
  if (source.kind === 'job') return parseJob(source.jobId, instructions);
  if (source.kind === 'text') return parseText(source.text, instructions);
  if (source.kind === 'copy') throw new Error('Esta rutina es una copia: editala directamente.');
  return generateRoutine({ ...source.params, notes: [source.params.notes, instructions].filter(Boolean).join('\n') });
}

export type AiRoutine = {
  name: string;
  blocks: { kind: BlockKind; name: string; exercises: { name: string; original?: string; sets: number; scheme: string; notes?: string; confidence?: number; equipment?: import('./equipment').Equipment; question?: string; superset?: boolean }[] }[];
};

/** Guarda la rutina revisada y busca videos en segundo plano. */
export async function saveDraftRoutine(draft: DraftRoutine, opts: { jobId?: string; activate: boolean }) {
  const routine = await createRoutine({ name: draft.name.trim() || 'Rutina', source: opts.jobId ? 'import' : 'manual', activate: opts.activate });
  const newExercises: Exercise[] = [];
  for (const [bi, b] of draft.blocks.entries()) {
    const block = await addBlock(routine.id, b.kind, b.name.trim() || `Bloque ${bi + 1}`, bi);
    for (const [ei, e] of b.exercises.entries()) {
      if (!e.name.trim()) continue;
      const { blockExerciseId, ...ex } = await saveBlockExercise({ blockId: block.id, name: e.name, scheme: e.scheme, sets: e.sets, notes: e.notes, position: ei });
      newExercises.push(ex);
      // Superserie con el siguiente (no aplica al último del bloque). Si falta la migración, se guarda sin unir.
      if (e.superset && ei < b.exercises.length - 1) await setSuperset(blockExerciseId, true).catch(() => {});
      // Tipo de carga sugerido por la IA, solo si el ejercicio todavía no tiene uno (si falta la migración, se deduce del nombre).
      if (e.equipment && !ex.equipment) {
        await setExerciseEquipment(ex.id, e.equipment, e.equipment === 'barbell' ? 20 : null).catch(() => {});
      }
    }
  }
  if (opts.jobId) await supabase.from('import_jobs').update({ status: 'saved' }).eq('id', opts.jobId);
  // No bloquea al usuario: si falla la cuota de YouTube, el ejercicio queda sin video y se puede buscar después.
  void Promise.allSettled(newExercises.map(autoAssignVideo));
  return routine;
}

// Entrenamientos --------------------------------------------------------------------
/** Crea la sesión. Con id (generado en el teléfono) es idempotente: reintentarla sin conexión no la duplica. */
export async function startSession(routineId: string, blockId: string, id?: string, startedAt?: string): Promise<{ id: string }> {
  if (!id) return unwrap(await supabase.from('workout_sessions').insert({ routine_id: routineId, block_id: blockId }).select('id').single());
  const row = { id, routine_id: routineId, block_id: blockId, started_at: startedAt ?? new Date().toISOString() };
  unwrap(await supabase.from('workout_sessions').upsert(row, { onConflict: 'id', ignoreDuplicates: true }));
  return { id };
}

export async function finishSession(id: string, notes?: string, finishedAt?: string) {
  const patch: Record<string, unknown> = { finished_at: finishedAt ?? new Date().toISOString() };
  if (notes !== undefined) patch.notes = notes.trim() || null;
  unwrap(await supabase.from('workout_sessions').update(patch).eq('id', id));
}

/** Notas libres del entrenamiento ("dormí mal", "me molestó el hombro"). */
export async function setSessionNotes(id: string, notes: string) {
  unwrap(await supabase.from('workout_sessions').update({ notes: notes.trim() || null }).eq('id', id));
}

export type UpsertSetInput = {
  sessionId: string; blockExerciseId: string; exerciseId: string; setNumber: number;
  reps: number | null; targetReps: number | null; weightKg: number | null; done: boolean;
  sideKg?: number | null; baseKg?: number | null; parts?: SetPart[] | null; rir?: number | null;
};

export async function upsertSet(input: UpsertSetInput) {
  const row: Record<string, unknown> = {
    session_id: input.sessionId, block_exercise_id: input.blockExerciseId, exercise_id: input.exerciseId,
    set_number: input.setNumber, reps: input.reps, weight_kg: input.weightKg, done: input.done,
    target_reps: input.targetReps, side_kg: input.sideKg ?? null, base_kg: input.baseKg ?? null,
    parts: input.parts ?? null, rir: input.rir ?? null,
  };
  const opts = { onConflict: 'session_id,block_exercise_id,set_number' };
  // Si todavía no se aplicaron las migraciones nuevas, se guarda igual sin esas columnas.
  for (let attempt = 0; attempt <= OPTIONAL_SET_COLUMNS.length; attempt++) {
    const res = await supabase.from('set_logs').upsert(row, opts);
    const missing = res.error ? OPTIONAL_SET_COLUMNS.find((c) => c in row && res.error!.message.includes(c)) : undefined;
    if (!missing) return unwrap(res);
    delete row[missing];
  }
}
const OPTIONAL_SET_COLUMNS = ['target_reps', 'side_kg', 'base_kg', 'parts', 'rir'];

/** Guarda cómo se carga el ejercicio (barra, mancuernas…) y el peso de la barra o del carro. */
export async function setExerciseEquipment(exerciseId: string, equipment: import('./equipment').Equipment, barWeightKg: number | null) {
  const { error } = await supabase.from('exercises').update({ equipment, bar_weight_kg: barWeightKg }).eq('id', exerciseId);
  if (error && /equipment|bar_weight_kg/.test(error.message)) {
    throw new Error('Falta aplicar la migración de tipos de carga en Supabase (supabase/migrations/20261211010000_equipment.sql).');
  }
  if (error) throw new Error(error.message);
}

/** Últimas series registradas de cada ejercicio (de cualquier sesión anterior), para precargar pesos. */
export async function lastSetsByExercise(exerciseIds: string[], excludeSessionId?: string): Promise<Record<string, SetLog[]>> {
  if (exerciseIds.length === 0) return {};
  let q = supabase.from('set_logs').select('*').in('exercise_id', exerciseIds).eq('done', true)
    .order('created_at', { ascending: false }).limit(300);
  if (excludeSessionId) q = q.neq('session_id', excludeSessionId);
  const rows: SetLog[] = unwrap(await q);
  const out: Record<string, SetLog[]> = {};
  for (const r of rows) {
    const list = (out[r.exercise_id] ??= []);
    if (list.length === 0 || list[0].session_id === r.session_id) list.push(r);
  }
  for (const k in out) out[k].sort((a, b) => a.set_number - b.set_number);
  return out;
}

export async function sessionSets(sessionId: string): Promise<SetLog[]> {
  return unwrap(await supabase.from('set_logs').select('*').eq('session_id', sessionId));
}

export async function recentSessions(limit = 10) {
  return unwrap(await supabase.from('workout_sessions')
    .select('id, started_at, finished_at, notes, block:routine_blocks(name), routine:routines(name)')
    .order('started_at', { ascending: false }).limit(limit)) as unknown as {
      id: string; started_at: string; finished_at: string | null; notes: string | null; block: { name: string } | null; routine: { name: string } | null;
    }[];
}

// Progreso ---------------------------------------------------------------------------
type LogWithTarget = LogRow & { block_exercise: { reps: number[] } | null };

/** Series hechas, con el objetivo de reps (de la serie o, si es vieja, de la rutina). */
export async function doneLogs(exerciseId?: string): Promise<LogRow[]> {
  // Supabase devuelve como máximo 1000 filas por consulta: se lee en páginas.
  const PAGE = 1000;
  const rows: LogWithTarget[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from('set_logs').select('*, block_exercise:block_exercises(reps)').eq('done', true);
    if (exerciseId) q = q.eq('exercise_id', exerciseId);
    const page: LogWithTarget[] = unwrap(await q.order('created_at').order('id').range(from, from + PAGE - 1));
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows.map(({ block_exercise, ...l }) => ({
    ...l,
    target_reps: l.target_reps ?? block_exercise?.reps?.[l.set_number - 1] ?? null,
  }));
}

export async function finishedSessions(): Promise<SessionRow[]> {
  return unwrap(await supabase.from('workout_sessions').select('id, started_at, finished_at, block_id, notes')
    .not('finished_at', 'is', null).order('started_at'));
}

export type ExerciseOverview = {
  exercise: Exercise;
  sessions: number;
  metric: Metric;
  last: number;
  best: number;
  /** Cambio de la última sesión contra la anterior. */
  delta: number | null;
  spark: number[];
};

export type ProgressOverview = {
  weeklyTarget: number;
  weeks: Week[];
  streak: number;
  totalSessions: number;
  records: (PersonalRecord & { name: string })[];
  groups: { title: string; items: ExerciseOverview[] }[];
  /** Series por grupo muscular: esta semana y el promedio de las 4 anteriores. */
  muscles: { muscle: Muscle; week: number; avg: number }[];
  /** Días entrenados (AAAA-MM-DD, hora local) para el calendario. */
  days: string[];
};

export async function progressOverview(): Promise<ProgressOverview> {
  const [exercises, sessions, logs, routine] = await Promise.all([
    supabase.from('exercises').select('*').order('name').then(unwrap) as Promise<Exercise[]>,
    finishedSessions(),
    doneLogs(),
    getActiveRoutine(),
  ]);
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const byExercise = new Map<string, LogRow[]>();
  const volumeBySession = new Map<string, number>();
  for (const l of logs) {
    (byExercise.get(l.exercise_id) ?? byExercise.set(l.exercise_id, []).get(l.exercise_id)!).push(l);
    volumeBySession.set(l.session_id, (volumeBySession.get(l.session_id) ?? 0) + segmentsOf(l).reduce((a, x) => a + x.kg * x.reps, 0));
  }

  const overview = new Map<string, ExerciseOverview>();
  const allRecords: (PersonalRecord & { name: string })[] = [];
  for (const e of exercises) {
    const rows = byExercise.get(e.id);
    if (!rows?.length) continue;
    const ss = summarize(rows, sessionMap);
    const metric = mainMetric(ss);
    const values = ss.map((x) => x[metric]);
    overview.set(e.id, {
      exercise: e, sessions: ss.length, metric,
      last: values.at(-1) ?? 0, best: Math.max(...values),
      delta: values.length > 1 ? values.at(-1)! - values.at(-2)! : null,
      spark: values.slice(-8),
    });
    allRecords.push(...records(e.id, ss).map((r) => ({ ...r, name: e.name })));
  }

  // Agrupado como la rutina activa; lo demás va a "Otros ejercicios".
  const used = new Set<string>();
  const groups: ProgressOverview['groups'] = [];
  for (const b of routine?.routine_blocks ?? []) {
    const items = b.block_exercises.map((be) => be.exercise_id)
      .filter((id) => overview.has(id) && !used.has(id))
      .map((id) => { used.add(id); return overview.get(id)!; });
    if (items.length) groups.push({ title: b.name, items });
  }
  const rest = [...overview.values()].filter((o) => !used.has(o.exercise.id));
  if (rest.length) groups.push({ title: groups.length ? 'Otros ejercicios' : 'Ejercicios', items: rest });

  // Series por grupo muscular (una serie compuesta cuenta como una).
  const muscleOfId = new Map(exercises.map((e) => [e.id, muscleOf(e)]));
  const thisWeek = weekStart(new Date()).getTime();
  const fourBefore = thisWeek - 28 * 86400_000;
  const perMuscle = new Map<Muscle, { week: number; prev: number }>();
  for (const l of logs) {
    const s = sessionMap.get(l.session_id);
    if (!s) continue;
    const t = Date.parse(s.started_at);
    if (t < fourBefore) continue;
    const m = muscleOfId.get(l.exercise_id) ?? 'other';
    const cur = perMuscle.get(m) ?? { week: 0, prev: 0 };
    if (t >= thisWeek) cur.week++; else cur.prev++;
    perMuscle.set(m, cur);
  }
  const muscles = [...perMuscle.entries()].map(([muscle, v]) => ({ muscle, week: v.week, avg: v.prev / 4 }))
    .sort((a, b) => b.week - a.week || b.avg - a.avg);
  const days = [...new Set(sessions.map((s) => localDay(s.started_at)))];

  const weeklyTarget = routine?.routine_blocks.filter((b) => b.kind === 'day').length || 3;
  const list = weeks(sessions, volumeBySession, 8);
  const since = Date.now() - 30 * 86400_000;
  return {
    weeklyTarget,
    weeks: list,
    streak: streak(list, weeklyTarget),
    totalSessions: sessions.length,
    records: allRecords.filter((r) => Date.parse(r.date) >= since).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    groups,
    muscles,
    days,
  };
}

/** Fecha local AAAA-MM-DD. */
export function localDay(iso: string | Date) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function exerciseProgress(exerciseId: string): Promise<{ exercise: Exercise; sessions: ExerciseSession[]; bodyweight: boolean }> {
  const [exercise, logs, sessions] = await Promise.all([
    getExercise(exerciseId),
    doneLogs(exerciseId),
    finishedSessions(),
  ]);
  const ss = summarize(logs, new Map(sessions.map((s) => [s.id, s])));
  return { exercise, sessions: ss, bodyweight: isBodyweight(ss) };
}

export async function getBlockExercise(id: string): Promise<import('./types').BlockExercise> {
  return unwrap(await supabase.from('block_exercises').select('*, exercise:exercises(*)').eq('id', id).single());
}

export async function getExercise(id: string): Promise<Exercise> {
  return unwrap(await supabase.from('exercises').select('*').eq('id', id).single());
}

export async function getBlock(id: string): Promise<import('./types').Block> {
  const b = unwrap(await supabase.from('routine_blocks').select('*, block_exercises(*, exercise:exercises(*))').eq('id', id).single()) as import('./types').Block;
  b.block_exercises.sort((a, c) => a.position - c.position);
  return b;
}

/** Sesión sin terminar de este bloque en las últimas 12 h (para retomar). */
export async function openSessionForBlock(blockId: string): Promise<{ id: string; notes: string | null; started_at: string } | null> {
  const since = new Date(Date.now() - 12 * 3600_000).toISOString();
  return unwrap(await supabase.from('workout_sessions').select('id, notes, started_at').eq('block_id', blockId).is('finished_at', null)
    .gte('started_at', since).order('started_at', { ascending: false }).limit(1).maybeSingle());
}

// Análisis del progreso con IA ----------------------------------------------------------
export type Insight = { kind: 'good' | 'stall' | 'imbalance' | 'deload' | 'tip'; title: string; text: string };
export type Analysis = { headline: string; insights: Insight[]; at: string };

/** Resumen compacto de los datos (sin nombres ni mails) para que la IA lo analice. */
export async function analyzeProgress(): Promise<Analysis> {
  const o = await progressOverview();
  const round = (n: number) => Math.round(n * 10) / 10;
  const summary = {
    weeklyTarget: o.weeklyTarget,
    streakWeeks: o.streak,
    totalSessions: o.totalSessions,
    weeks: o.weeks.map((w) => ({ start: localDay(w.start), sessions: w.count, volumeKg: Math.round(w.volume) })),
    setsPerMuscle: o.muscles.map((m) => ({ muscle: m.muscle, thisWeek: m.week, avgPrev4Weeks: round(m.avg) })),
    exercises: o.groups.flatMap((g) => g.items).map((i) => ({
      name: i.exercise.name, metric: i.metric, sessions: i.sessions, lastSessions: i.spark.map(round), best: round(i.best),
    })),
    recentRecords: o.records.map((r) => ({ exercise: r.name, date: r.date.slice(0, 10), value: round(r.value), metric: r.metric })),
  };
  const res = await invoke<{ result: Omit<Analysis, 'at'> }>('ai-coach', { action: 'analyze', summary });
  return { ...res.result, at: new Date().toISOString() };
}

// Biblioteca -----------------------------------------------------------------------------
/** Grupo muscular elegido a mano (pisa al deducido por el nombre). */
export async function setExerciseMuscle(exerciseId: string, muscle: Muscle | null) {
  const { error } = await supabase.from('exercises').update({ muscle_group: muscle }).eq('id', exerciseId);
  if (error && /muscle_group/.test(error.message)) {
    throw new Error('Falta aplicar la migración de v1.3 en Supabase (supabase/migrations/20261216000000_v13.sql).');
  }
  if (error) throw error;
}

/** Suma un ejercicio del catálogo a tu biblioteca, con su grupo, tipo de carga y tutorial. */
export async function addFromCatalog(item: import('./catalog').CatalogItem) {
  const ex = await ensureExercise(item.name);
  await Promise.allSettled([
    setExerciseMuscle(ex.id, item.muscle),
    ex.equipment ? Promise.resolve() : setExerciseEquipment(ex.id, item.equipment, item.equipment === 'barbell' ? 20 : null),
  ]);
  void autoAssignVideo(ex).catch(() => {});
  return ex;
}
