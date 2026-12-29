import { useSyncExternalStore } from 'react';
import * as Crypto from 'expo-crypto';
import { supabase } from './supabase';
import { finishSession, setSessionNotes, startSession, upsertSet, type UpsertSetInput } from './api';
import type { SetLog } from './types';

/**
 * Cola de escrituras del entrenamiento: todo lo que se anota se guarda primero en el teléfono
 * y se sube cuando hay conexión. Así se puede entrenar en un sótano sin señal.
 * Cada operación es idempotente (upsert por clave), así que reintentar no duplica nada.
 */
export type Op =
  | { kind: 'session'; id: string; routineId: string; blockId: string; startedAt: string }
  | { kind: 'set'; input: UpsertSetInput }
  | { kind: 'notes'; sessionId: string; notes: string }
  | { kind: 'finish'; sessionId: string; notes?: string; finishedAt: string };

type Entry = { op: Op; userId: string; key: string };

const KEY = 'forja.outbox';
const storage = () => globalThis.localStorage as Storage | undefined;

function read(): Entry[] {
  try {
    return JSON.parse(storage()?.getItem(KEY) ?? '[]') as Entry[];
  } catch {
    return [];
  }
}

let entries: Entry[] = read();
const listeners = new Set<() => void>();
const flushedListeners = new Set<() => void>();
let lastError: string | null = null;

function write(next: Entry[]) {
  entries = next;
  storage()?.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

/** Clave para quedarse solo con la última versión de cada cosa (la serie 3 editada dos veces se sube una vez). */
function keyOf(op: Op) {
  switch (op.kind) {
    case 'session': return `session:${op.id}`;
    case 'set': return `set:${op.input.sessionId}:${op.input.blockExerciseId}:${op.input.setNumber}`;
    case 'notes': return `notes:${op.sessionId}`;
    case 'finish': return `finish:${op.sessionId}`;
  }
}

export const newId = () => Crypto.randomUUID();

/** Corte de red (no un error del servidor): la operación queda en la cola para reintentar. */
export function isNetworkError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return e instanceof TypeError || /network|fetch|timed? ?out|load failed|offline|connection/i.test(msg);
}

async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function enqueue(op: Op) {
  const userId = await currentUserId();
  if (!userId) throw new Error('Tu sesión expiró. Volvé a iniciar sesión.');
  const key = keyOf(op);
  const rest = entries.filter((e) => e.key !== key);
  // El orden importa: la sesión va antes que sus series. Una versión nueva va al final.
  write([...rest, { op, userId, key }]);
  void flush();
}

async function run(op: Op) {
  switch (op.kind) {
    case 'session': return startSession(op.routineId, op.blockId, op.id, op.startedAt);
    case 'set': return upsertSet(op.input);
    case 'notes': return setSessionNotes(op.sessionId, op.notes);
    case 'finish': return finishSession(op.sessionId, op.notes, op.finishedAt);
  }
}

let flushing: Promise<void> | null = null;

/** Sube lo pendiente, en orden. Se detiene en el primer corte de red; un error del servidor descarta esa operación. */
export function flush(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    const userId = await currentUserId().catch(() => null);
    if (!userId) return;
    let done = 0;
    // Siempre toma la primera pendiente de la cola viva: lo que se anota mientras sube también entra.
    for (let entry = entries.find((x) => x.userId === userId); entry; entry = entries.find((x) => x.userId === userId)) {
      try {
        await withTimeout(run(entry.op), 15_000); // si se cuelga, se corta y se reintenta (es idempotente)
        lastError = null;
      } catch (e) {
        if (isNetworkError(e)) break;
        lastError = e instanceof Error ? e.message : String(e);
      }
      const ran = entry;
      write(entries.filter((x) => x !== ran)); // si se editó mientras subía, la versión nueva sigue en la cola
      done++;
    }
    if (done) flushedListeners.forEach((l) => l());
  })().finally(() => { flushing = null; });
  return flushing;
}

export const pendingCount = () => entries.length;
export const lastFlushError = () => lastError;

/** Cantidad de cosas sin subir, para mostrar "sin conexión · 3 pendientes". */
export function usePending() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => entries.length,
    () => entries.length,
  );
}

/** Avisa cuando se subió algo (para refrescar inicio y progreso). */
export function onFlushed(l: () => void) {
  flushedListeners.add(l);
  return () => { flushedListeners.delete(l); };
}

/** Olvida lo pendiente de una sesión (al descartarla o borrarla), para que no se vuelva a subir. */
export function dropSession(sessionId: string) {
  write(entries.filter((e) => {
    const op = e.op;
    if (op.kind === 'session') return op.id !== sessionId;
    if (op.kind === 'set') return op.input.sessionId !== sessionId;
    return op.sessionId !== sessionId;
  }));
}

/** Series que todavía no se subieron de una sesión, con la forma de las guardadas (para retomar sin conexión). */
export function pendingSets(sessionId: string): SetLog[] {
  return entries.flatMap((e) => (e.op.kind === 'set' && e.op.input.sessionId === sessionId ? [toLog(e.op.input)] : []));
}

export function pendingNotes(sessionId: string): string | null {
  const e = entries.find((x) => x.op.kind === 'notes' && x.op.sessionId === sessionId);
  return e?.op.kind === 'notes' ? e.op.notes : null;
}

function toLog(i: UpsertSetInput): SetLog {
  return {
    id: `local-${i.sessionId}-${i.blockExerciseId}-${i.setNumber}`,
    session_id: i.sessionId, block_exercise_id: i.blockExerciseId, exercise_id: i.exerciseId, set_number: i.setNumber,
    reps: i.reps, weight_kg: i.weightKg, done: i.done, target_reps: i.targetReps,
    side_kg: i.sideKg ?? null, base_kg: i.baseKg ?? null, parts: i.parts ?? null, rir: i.rir ?? null,
    created_at: new Date().toISOString(),
  } as SetLog;
}

/** Sesión empezada en este teléfono para un bloque (para retomarla aunque no haya señal). */
type LocalOpen = { id: string; startedAt: string };
const openKey = (blockId: string) => `forja.open.${blockId}`;

export function getLocalOpen(blockId: string): LocalOpen | null {
  try {
    const v = JSON.parse(storage()?.getItem(openKey(blockId)) ?? 'null') as LocalOpen | null;
    // Igual que en el servidor: una sesión de hace más de 12 h ya no se retoma.
    return v && Date.now() - new Date(v.startedAt).getTime() < 12 * 3600_000 ? v : null;
  } catch {
    return null;
  }
}
export const setLocalOpen = (blockId: string, v: LocalOpen | null) =>
  v ? storage()?.setItem(openKey(blockId), JSON.stringify(v)) : storage()?.removeItem(openKey(blockId));

/** Copia local de un dato leído (últimos pesos, etc.) para tenerlo sin conexión. */
export async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  try {
    const v = await load();
    storage()?.setItem(`forja.cache.${key}`, JSON.stringify(v));
    return v;
  } catch (e) {
    const raw = storage()?.getItem(`forja.cache.${key}`);
    if (raw != null && isNetworkError(e)) return JSON.parse(raw) as T;
    throw e;
  }
}

/** Sin señal un pedido puede quedar colgado (y supabase-js reintenta las lecturas): pasado este tiempo se sigue con lo guardado. */
export function withTimeout<T>(p: Promise<T>, ms = 4000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout: sin conexión')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}
