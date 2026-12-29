import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Alert, Switch, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import {
  getBlock, lastSetsByExercise, listExercises, openSessionForBlock, replaceBlockExercise, sessionSets, setExerciseEquipment, type UpsertSetInput,
} from '@/lib/api';
import { endsRound, supersetLabels } from '@/lib/superset';
import { SwapExercise } from '@/components/SwapExercise';
import { OfflineBadge } from '@/components/OfflineBadge';
import { cached, enqueue, flush, getLocalOpen, newId, pendingCount, pendingNotes, pendingSets, setLocalOpen, withTimeout } from '@/lib/outbox';
import { EQUIPMENT, baseOf, equipmentOf, sideFromTotal, totalFromSide, type Equipment } from '@/lib/equipment';
import { EquipmentPicker } from '@/components/EquipmentPicker';
import { PlateCalculator } from '@/components/PlateCalculator';
import { formatKg, formatSet, parseDecimal } from '@/lib/text';
import { fmtW, fromUnit, unitColumn, useUnit } from '@/lib/units';
import { repsDiff } from '@/lib/stats';
import { suggest, warmupSets } from '@/lib/progression';
import { parseScheme } from '@/lib/reps';
import { Body, Button, Display, ErrorBox, Field, IconButton, Label, Loading, PressableScale, Row, Screen } from '@/components/ui';
import { ExerciseCard } from '@/components/ExerciseCard';
import { RestPicker, RestTimer } from '@/components/RestTimer';
import { cancelRestEnd, getRestSeconds, nextSetText, scheduleRestEnd, setRestSeconds, type NextSet } from '@/lib/rest';
import { useKeepAwake } from 'expo-keep-awake';
import { useWatchSettings } from '@/lib/watch';
import { writeWorkout } from '@/lib/health';
import { onWatchMessage, setWatchState } from 'forja-wear';
import { Icon } from '@/components/Icon';
import { DiffPill } from '@/components/DiffPill';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts, radius } from '@/lib/theme';
import type { BlockExercise, Exercise, SetLog, SetPart } from '@/lib/types';

/** kg es lo que se escribe: el peso por lado con barra o discos, o el peso directo en los demás casos.
 *  parts: tramos de una serie compuesta (drop set / rest-pause), cada uno con sus reps y su peso. */
type PartState = { reps: string; kg: string };
type SetState = { reps: string; kg: string; done: boolean; parts?: PartState[]; rir?: number | null };
type Gear = { equipment: Equipment; base: number };

const restDeadline = (seconds: number) => Date.now() + seconds * 1000;
/** Suma o resta segundos al descanso (como mínimo queda 1 s). */
const shiftRest = (endsAt: number, seconds: number) => Math.max(Date.now() + 1000, endsAt + seconds * 1000);

const QUICK_NOTES = ['Me sentí fuerte', 'Dormí mal', 'Con molestias', 'Poco tiempo', 'Máquina ocupada'];

/** Tramos objetivo de cada serie según el esquema ("10-8-6+15-6+15" → [[10],[8],[6,15],[6,15]]). */
function targetParts(be: BlockExercise): (number[] | null)[] {
  const parsed = parseScheme(be.scheme, be.reps.length);
  const ok = parsed.valid && parsed.parts.length === be.reps.length;
  return be.reps.map((_, i) => (ok && parsed.parts[i].length > 1 ? parsed.parts[i] : null));
}

/** Series iniciales de un ejercicio: lo ya guardado en esta sesión o, si no, el peso de la última vez. */
function buildSets(be: BlockExercise, eq: Equipment, base: number, current: SetLog[], prevList: SetLog[] | undefined): SetState[] {
  const tp = targetParts(be);
  return be.reps.map((target, i) => {
    const saved = current.find((s) => s.block_exercise_id === be.id && s.set_number === i + 1);
    const last = prevList?.[i] ?? prevList?.at(-1);
    const from = saved?.weight_kg != null ? saved : last?.weight_kg != null ? last : null;
    const kg = from ? fmtW(inputFromLog(from, eq, base)) : '';
    const state: SetState = { reps: String(saved?.reps ?? (target || '')), kg, done: saved?.done ?? false, rir: saved?.rir ?? null };
    const segs = tp[i];
    if (segs) {
      // Pesos de cada tramo: lo guardado en esta sesión, si no lo de la última vez; el 1er tramo cae al peso de la serie.
      const src = saved?.parts ?? (last?.parts && last.parts.length === segs.length ? last.parts : null);
      state.parts = segs.map((t, j) => ({
        reps: String(src?.[j]?.reps ?? t),
        kg: src?.[j] ? fmtW(partInput(src[j], eq, base)) : j === 0 ? kg : '',
      }));
    }
    return state;
  });
}

/** Reps hechas en una serie (suma de los tramos si es compuesta). */
const repsOf = (s: SetState) => (s.parts ? s.parts.reduce((a, p) => a + (Number(p.reps) || 0), 0) : Number(s.reps) || 0);

/** Pantalla encendida mientras entrenás (se puede apagar en Perfil → Reloj, por ejemplo con Apple Watch). */
function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function Workout() {
  const { blockId } = useLocalSearchParams<{ blockId: string }>();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const block = useQuery({ queryKey: ['block', blockId], queryFn: () => getBlock(blockId) });
  const sessionId = useRef<string | null>(null);
  const startedAtRef = useRef<string | null>(null); // para guardar el entrenamiento en Health Connect
  const [sets, setSets] = useState<Record<string, SetState[]>>({});
  const [previous, setPrevious] = useState<Record<string, SetLog[]>>({});
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [restSeconds, setRestSecondsState] = useState(getRestSeconds);
  const unit = useUnit();
  const watchPrefs = useWatchSettings();

  // Descanso: la cuenta en pantalla y una notificación para cuando no la estás mirando.
  // Al sumar o restar segundos se mantiene la próxima serie que ya se había calculado.
  const nextRef = useRef<NextSet | null>(null);
  const changeRest = useCallback((endsAt: number | null, next?: NextSet | null) => {
    if (next !== undefined) nextRef.current = next;
    setRestEndsAt(endsAt);
    if (endsAt) scheduleRestEnd(endsAt, nextRef.current); else cancelRestEnd();
  }, []);
  useEffect(() => () => { cancelRestEnd(); }, []);
  const [ready, setReady] = useState(false);
  const [gear, setGear] = useState<Record<string, Gear>>({});
  const [plateFor, setPlateFor] = useState<string | null>(null); // block_exercise con la calculadora abierta
  const [notes, setNotes] = useState('');
  const [askRir, setAskRir] = useState(() => globalThis.localStorage?.getItem('forja.rir') === '1');
  const [applied, setApplied] = useState<Record<string, boolean>>({}); // sugerencias ya aplicadas o descartadas
  const [warmOpen, setWarmOpen] = useState<Record<string, boolean>>({});
  const [swaps, setSwaps] = useState<Record<string, Exercise>>({}); // ejercicios cambiados solo por hoy
  const [swapFor, setSwapFor] = useState<string | null>(null);

  // Ejercicios del bloque con los cambios de hoy aplicados.
  const items: BlockExercise[] = (block.data?.block_exercises ?? []).map((be) =>
    swaps[be.id] ? { ...be, exercise: swaps[be.id], exercise_id: swaps[be.id].id } : be);
  const tags = supersetLabels(items);

  // Precarga: sesión abierta (si se retoma) y últimos pesos de cada ejercicio.
  useEffect(() => {
    if (!block.data) return;
    (async () => {
      // Sesión abierta: la del servidor o, sin conexión, la que se empezó en este teléfono.
      const local = getLocalOpen(blockId);
      const remote = await withTimeout(openSessionForBlock(blockId)).catch(() => undefined);
      const open = remote ?? (local ? { id: local.id, notes: null } : null);
      sessionId.current = open?.id ?? null;
      startedAtRef.current = remote?.started_at ?? local?.startedAt ?? null;
      const savedNotes = open ? pendingNotes(open.id) ?? open.notes : null;
      if (savedNotes) setNotes(savedNotes);
      const server = open && remote ? await withTimeout(sessionSets(open.id)).catch(() => [] as SetLog[]) : [];
      // Lo pendiente de subir pisa a lo del servidor (es más nuevo).
      const pending = open ? pendingSets(open.id) : [];
      const current = [
        ...server.filter((r) => !pending.some((p) => p.block_exercise_id === r.block_exercise_id && p.set_number === r.set_number)),
        ...pending,
      ];
      // Si se retoma una sesión donde se cambió un ejercicio, se recupera el cambio.
      const swapped: Record<string, string> = {};
      for (const row of current) {
        const be = block.data.block_exercises.find((x) => x.id === row.block_exercise_id);
        if (be && row.exercise_id !== be.exercise_id) swapped[be.id] = row.exercise_id;
      }
      const resumed: Record<string, Exercise> = {};
      if (Object.keys(swapped).length) {
        const all = await withTimeout(listExercises()).catch(() => [] as Exercise[]);
        for (const [beId, exId] of Object.entries(swapped)) {
          const ex = all.find((e) => e.id === exId);
          if (ex) resumed[beId] = ex;
        }
      }
      const items = block.data.block_exercises.map((be) =>
        resumed[be.id] ? { ...be, exercise: resumed[be.id], exercise_id: resumed[be.id].id } : be);
      const prev = await cached(`prev.${blockId}`, () => withTimeout(lastSetsByExercise(items.map((i) => i.exercise_id), open?.id)))
        .catch(() => ({} as Record<string, SetLog[]>));
      setPrevious(prev);
      setSwaps(resumed);
      const init: Record<string, SetState[]> = {};
      const g: Record<string, Gear> = {};
      for (const be of items) {
        const eq = equipmentOf(be.exercise, block.data.kind);
        const base = baseOf(be.exercise, block.data.kind);
        g[be.exercise_id] = { equipment: eq, base };
        init[be.id] = buildSets(be, eq, base, current, prev[be.exercise_id]);
      }
      setGear(g);
      setSets(init);
      setReady(true);
    })();
  }, [block.data, blockId]);

  // La sesión se crea con un id generado en el teléfono: se puede entrenar sin conexión y se sube después.
  const ensureSession = useCallback(async () => {
    if (!sessionId.current) {
      const id = newId();
      const startedAt = new Date().toISOString();
      await enqueue({ kind: 'session', id, routineId: block.data!.routine_id, blockId, startedAt });
      setLocalOpen(blockId, { id, startedAt });
      sessionId.current = id;
      startedAtRef.current = startedAt;
    }
    return sessionId.current;
  }, [block.data, blockId]);

  async function persist(be: BlockExercise, index: number, next: SetState) {
    // Se guarda en el teléfono y se sube en cuanto haya conexión.
    const save = (input: UpsertSetInput) => enqueue({ kind: 'set', input });
    try {
      const sid = await ensureSession();
      const { equipment, base } = gear[be.exercise_id] ?? { equipment: equipmentOf(be.exercise, block.data!.kind), base: baseOf(be.exercise, block.data!.kind) };
      const perSide = EQUIPMENT[equipment].perSide;
      const read = (kg: string) => {
        const value = equipment === 'bodyweight' ? null : fromUnit(parseDecimal(kg));
        return { total: perSide ? totalFromSide(value, base) : value, side: perSide ? value : null };
      };
      if (next.parts) {
        const segs = targetParts(be)[index] ?? [];
        const parts: SetPart[] = next.parts.map((p, j) => {
          const w = read(p.kg);
          return { reps: Number(p.reps) || null, kg: w.total, side: w.side, target: segs[j] ?? null };
        });
        // La fila guarda el total de reps y el tramo más pesado: el progreso y los récords siguen funcionando.
        const heaviest = parts.reduce((a, p) => ((p.kg ?? -1) > (a.kg ?? -1) ? p : a), parts[0]);
        await save({
          sessionId: sid, blockExerciseId: be.id, exerciseId: be.exercise_id, setNumber: index + 1,
          reps: repsOf(next) || null, targetReps: be.reps[index] || null,
          weightKg: heaviest?.kg ?? null, sideKg: heaviest?.side ?? null, baseKg: perSide ? base : null,
          parts, rir: next.rir ?? null, done: next.done,
        });
        return;
      }
      const w = read(next.kg);
      await save({
        sessionId: sid, blockExerciseId: be.id, exerciseId: be.exercise_id, setNumber: index + 1,
        reps: Number(next.reps) || null, targetReps: be.reps[index] || null,
        weightKg: w.total, sideKg: w.side, baseKg: perSide ? base : null,
        rir: next.rir ?? null, done: next.done,
      });
    } catch (e) {
      Alert.alert('No se guardó la serie', e instanceof Error ? e.message : String(e));
    }
  }

  function update(be: BlockExercise, index: number, patch: Partial<SetState>, save = false) {
    const list = [...(sets[be.id] ?? [])];
    list[index] = { ...list[index], ...patch };
    setSets((all) => ({ ...all, [be.id]: list }));
    if (save) persist(be, index, list[index]);
  }

  function updatePart(be: BlockExercise, index: number, part: number, patch: Partial<PartState>) {
    const list = [...(sets[be.id] ?? [])];
    const cur = list[index];
    const parts = (cur.parts ?? []).map((p, j) => (j === part ? { ...p, ...patch } : p));
    list[index] = { ...cur, parts };
    setSets((all) => ({ ...all, [be.id]: list }));
  }

  /** Cambia el tipo de carga: convierte lo escrito para que el total no cambie y lo guarda en el ejercicio. */
  async function changeGear(be: BlockExercise, equipment: Equipment, base: number | null) {
    const prevGear = gear[be.exercise_id];
    const next: Gear = { equipment, base: base ?? 0 };
    const wasSide = EQUIPMENT[prevGear.equipment].perSide, isSide = EQUIPMENT[equipment].perSide;
    if (wasSide !== isSide) {
      const convert = (kg: string) => {
        const v = fromUnit(parseDecimal(kg));
        if (v == null) return kg;
        return fmtW(isSide ? sideFromTotal(v, next.base) : totalFromSide(v, prevGear.base));
      };
      setSets((all) => {
        const out = { ...all };
        for (const item of items.filter((x) => x.exercise_id === be.exercise_id)) {
          out[item.id] = (all[item.id] ?? []).map((st) => ({
            ...st, kg: convert(st.kg), parts: st.parts?.map((p) => ({ ...p, kg: convert(p.kg) })),
          }));
        }
        return out;
      });
    }
    setGear((all) => ({ ...all, [be.exercise_id]: next }));
    try {
      await setExerciseEquipment(be.exercise_id, equipment, isSide ? next.base : null);
      qc.invalidateQueries({ queryKey: ['block'] });
    } catch (e) {
      Alert.alert('No se guardó el tipo de carga', e instanceof Error ? e.message : String(e));
    }
  }

  /** Marca o desmarca una serie. patch: reps o peso que llegan del reloj. */
  function toggleDone(be: BlockExercise, index: number, patch: Partial<SetState> = {}) {
    const cur = sets[be.id][index];
    const done = !cur.done;
    Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    update(be, index, { ...patch, done }, true);
    // En una superserie se pasa directo al ejercicio siguiente: el descanso va al cerrar la vuelta.
    if (done && endsRound(items, items.findIndex((x) => x.id === be.id))) {
      changeRest(restDeadline(restSeconds), nextSet({ ...sets, [be.id]: sets[be.id].map((s, i) => (i === index ? { ...s, ...patch, done } : s)) }, be.id));
    }
  }

  /** La próxima serie sin hacer (primero en este ejercicio, después en los siguientes), para el aviso del descanso. */
  function nextSet(all: Record<string, SetState[]>, fromId: string): NextSet | null {
    const start = Math.max(0, items.findIndex((x) => x.id === fromId));
    for (const be of [...items.slice(start), ...items.slice(0, start)]) {
      const list = all[be.id] ?? [];
      const i = list.findIndex((s) => !s.done);
      if (i < 0) continue;
      const s = list[i];
      const eq = gear[be.exercise_id]?.equipment;
      const perSide = eq === 'barbell' || eq === 'plate_loaded';
      const reps = s.parts ? s.parts.map((p) => p.reps).join('+') : s.reps;
      return {
        exercise: be.exercise.name, set: i + 1, total: list.length, reps,
        weight: s.kg ? `${s.kg} ${unit}${perSide ? ' por lado' : ''}` : undefined,
      };
    }
    return null;
  }

  /** Cambia el ejercicio de hoy (y, si se pide, también en la rutina). */
  async function swapExercise(be: BlockExercise, exercise: Exercise, alsoRoutine: boolean) {
    const kind = block.data!.kind;
    const eq = equipmentOf(exercise, kind);
    const base = baseOf(exercise, kind);
    const prev = await withTimeout(lastSetsByExercise([exercise.id], sessionId.current ?? undefined)).catch(() => ({} as Record<string, SetLog[]>));
    if (alsoRoutine) {
      try {
        await replaceBlockExercise(be.id, exercise.id);
        // La rutina cambia, pero esta pantalla no se recarga (no se pierde lo que estás anotando).
        qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'block' });
      } catch (e) {
        Alert.alert('No se cambió en la rutina', e instanceof Error ? e.message : String(e));
      }
    }
    const next = { ...be, exercise, exercise_id: exercise.id };
    setPrevious((p) => ({ ...p, [exercise.id]: prev[exercise.id] ?? [] }));
    setGear((all) => ({ ...all, [exercise.id]: { equipment: eq, base } }));
    setSets((all) => ({ ...all, [be.id]: buildSets(next, eq, base, [], prev[exercise.id]) }));
    setSwaps((all) => ({ ...all, [be.id]: exercise }));
    setApplied((a) => ({ ...a, [be.id]: false }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  async function finish() {
    const doneCount = Object.values(sets).flat().filter((s) => s.done).length;
    if (doneCount === 0) return router.back();
    if (sessionId.current) {
      const finishedAt = new Date().toISOString();
      await enqueue({ kind: 'finish', sessionId: sessionId.current, notes, finishedAt }).catch(() => {});
      setLocalOpen(blockId, null);
      await flush();
      // Samsung Health / Health Connect, si está conectado (en Expo Go no hace nada).
      void writeWorkout({ sessionId: sessionId.current, title: block.data!.name, start: startedAtRef.current ?? finishedAt, end: finishedAt, notes });
    }
    await qc.invalidateQueries();
    Alert.alert('¡Entrenamiento guardado!', pendingCount()
      ? `Registraste ${doneCount} series. Se guardaron en el teléfono y se suben solas cuando vuelva la conexión.`
      : `Registraste ${doneCount} series.`);
    router.back();
  }

  async function saveNotes(text = notes) {
    if (!sessionId.current && !text.trim()) return;
    try {
      await enqueue({ kind: 'notes', sessionId: await ensureSession(), notes: text });
    } catch (e) {
      Alert.alert('No se guardaron las notas', e instanceof Error ? e.message : String(e));
    }
  }

  function addQuickNote(t: string) {
    const next = notes.trim() ? `${notes.trim()}. ${t}` : t;
    setNotes(next);
    saveNotes(next);
  }

  /** Suma la subida sugerida a las series que faltan (al peso por lado si es con barra o discos). */
  function applyIncrement(be: BlockExercise, incKg: number) {
    const g = gear[be.exercise_id];
    const delta = EQUIPMENT[g.equipment].perSide ? incKg / 2 : incKg;
    const bump = (kg: string) => {
      const v = fromUnit(parseDecimal(kg));
      return v == null ? kg : fmtW(v + delta);
    };
    setSets((all) => ({
      ...all,
      [be.id]: (all[be.id] ?? []).map((st) => (st.done ? st : { ...st, kg: bump(st.kg), parts: st.parts?.map((p) => ({ ...p, kg: bump(p.kg) })) })),
    }));
    setApplied((a) => ({ ...a, [be.id]: true }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  function toggleRir(v: boolean) {
    setAskRir(v);
    globalThis.localStorage?.setItem('forja.rir', v ? '1' : '0');
  }

  /** Primera serie sin marcar de un ejercicio (la que viene). */
  const nextIndex = (be: BlockExercise) => {
    const list = sets[be.id] ?? [];
    const i = list.findIndex((x) => !x.done);
    return i === -1 ? list.length - 1 : i;
  };

  // Reloj (app de FORJA en Wear OS): se le manda el estado y se escuchan sus acciones.
  // En Expo Go no hay módulo y esto no hace nada.
  const watchState = buildWatchState();
  const watchJson = JSON.stringify(watchState);
  useEffect(() => { if (ready) void setWatchState(JSON.parse(watchJson)); }, [watchJson, ready]);
  useEffect(() => () => { void setWatchState({ v: 1, active: false }); }, []);
  const onWatch = useEffectEvent((path: string, data: unknown) => {
    const a = (data ?? {}) as { type?: string; beId?: string; set?: number; reps?: number; weight?: number; delta?: number };
    if (path === '/forja/hello') return void setWatchState(watchState);
    if (path !== '/forja/action') return;
    if (a.type === 'done' && a.beId && a.set) {
      const be = items.find((x) => x.id === a.beId);
      const cur = be ? sets[be.id]?.[a.set - 1] : undefined;
      if (!be || !cur || cur.done) return;
      const patch: Partial<SetState> = {};
      if (!cur.parts && a.reps != null) patch.reps = String(a.reps);
      if (!cur.parts && a.weight != null) patch.kg = a.weight ? formatKg(a.weight) : '';
      toggleDone(be, a.set - 1, patch);
    } else if (a.type === 'skipRest') {
      changeRest(null);
    } else if (a.type === 'rest' && restEndsAt) {
      changeRest(shiftRest(restEndsAt, a.delta ?? 15));
    }
  });
  useEffect(() => onWatchMessage((path, data) => onWatch(path, data)), []);

  /** Lo que muestra el reloj: la serie que toca, el descanso y lo que sigue. */
  function buildWatchState() {
    const next = nextSet(sets, items[0]?.id ?? '');
    let current = null;
    for (const be of items) {
      const list = sets[be.id] ?? [];
      const i = list.findIndex((x) => !x.done);
      if (i < 0) continue;
      const st = list[i];
      const eq = gear[be.exercise_id]?.equipment;
      current = {
        beId: be.id, exercise: be.exercise.name, set: i + 1, total: list.length,
        reps: st.parts ? null : Number(st.reps) || 0, repsText: st.parts ? st.parts.map((x) => x.reps).join('+') : st.reps,
        weight: parseDecimal(st.kg) ?? 0, unit, perSide: eq === 'barbell' || eq === 'plate_loaded', compound: !!st.parts,
      };
      break;
    }
    const all = Object.values(sets).flat();
    return {
      v: 1, active: true, block: block.data?.name ?? '', current, restEndsAt, next: nextSetText(next),
      done: all.filter((x) => x.done).length, totalSets: all.length,
    };
  }

  if (block.isLoading || (block.data && !ready)) return <Loading />;
  if (!block.data) return <Screen><ErrorBox error={block.error ?? 'Bloque no encontrado'} onRetry={block.refetch} /></Screen>;

  const all = Object.values(sets).flat();
  const progress = all.length ? all.filter((s) => s.done).length / all.length : 0;

  return (
    <View style={{ flex: 1 }}>
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevronLeft" label="Salir (lo registrado queda guardado)" onPress={() => router.back()} />
        <Label>{Math.round(progress * 100)}% completado</Label>
      </Row>
      <Display size={40}>{block.data.name}</Display>
      <OfflineBadge />
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.block, overflow: 'hidden' }}>
        <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: colors.data }} />
      </View>

      <RestPicker value={restSeconds} onChange={(s) => { setRestSecondsState(s); setRestSeconds(s); }} />
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Body size={14} weight="semibold">Anotar RIR</Body>
          <Body size={12} color={colors.muted}>Cuántas reps te quedaban en reserva (0 = al fallo). Afina la sugerencia de peso.</Body>
        </View>
        <Switch value={askRir} onValueChange={toggleRir} trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg} accessibilityLabel="Anotar RIR" />
      </Row>
      <Body size={13} color={colors.muted}>
        Las reps vienen cargadas con el objetivo. Si hiciste otra cantidad, cambiala y marcá la serie: vas a ver cuántas hiciste de más o de menos.
      </Body>

      {items.map((be, i) => {
        const prev = previous[be.exercise_id];
        const g = gear[be.exercise_id] ?? { equipment: equipmentOf(be.exercise, block.data!.kind), base: baseOf(be.exercise, block.data!.kind) };
        const noWeight = g.equipment === 'bodyweight';
        const info = EQUIPMENT[g.equipment];
        return (
          <ExerciseCard key={be.id} item={be} index={i} tag={tags[i]}
            footer={
              <View style={{ gap: 8 }}>
                {tags[i] && !endsRound(items, i) ? (
                  <Body size={12} color={colors.muted}>Superserie: después de cada serie pasá al siguiente sin descansar.</Body>
                ) : null}
                {!(sets[be.id] ?? []).some((x) => x.done) ? (
                  <PressableScale onPress={() => setSwapFor(be.id)} accessibilityRole="button" accessibilityLabel={`Cambiar ${be.exercise.name} por otro ejercicio`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 }}>
                    <Icon name="swap" color={colors.muted} />
                    <Body size={13} weight="semibold" color={colors.muted}>
                      {swaps[be.id] ? `Cambiado hoy (en lugar de ${block.data!.block_exercises[i].exercise.name})` : 'Cambiar ejercicio'}
                    </Body>
                  </PressableScale>
                ) : swaps[be.id] ? (
                  <Body size={12} color={colors.muted}>Cambiado hoy, en lugar de {block.data!.block_exercises[i].exercise.name}.</Body>
                ) : null}
                <View style={{ backgroundColor: colors.bg, borderRadius: radius.lg, padding: 12, gap: 4 }}>
                  <EquipmentPicker compact equipment={g.equipment} base={g.base} onChange={(eq, base) => changeGear(be, eq, base)} />
                  {info.perSide ? (
                    <Button title="¿Qué discos pongo?" icon="disc" variant="soft" size="md" style={{ marginTop: 6 }} onPress={() => setPlateFor(be.id)} />
                  ) : null}
                </View>
                {(() => {
                  const list = sets[be.id] ?? [];
                  const sug = !applied[be.id] && !list.some((x) => x.done) ? suggest(prev, be.reps, g.equipment) : null;
                  if (!sug) return null;
                  return (
                    <View style={{ backgroundColor: sug.kind === 'up' ? colors.ink : colors.bg, borderRadius: radius.lg, padding: 12, gap: 8 }}>
                      <Body size={14} weight="semibold" color={sug.kind === 'up' ? colors.bg : colors.ink}>💡 {sug.text}</Body>
                      <Row style={{ gap: 8 }}>
                        {sug.kind === 'up' && sug.incrementKg ? (
                          <Button title="Aplicar" size="md" variant="primary" style={{ flex: 1 }} onPress={() => applyIncrement(be, sug.incrementKg!)} />
                        ) : null}
                        <Button title={sug.kind === 'up' ? 'Hoy no' : 'Entendido'} size="md" variant="soft" style={{ flex: 1 }}
                          onPress={() => setApplied((a) => ({ ...a, [be.id]: true }))} />
                      </Row>
                    </View>
                  );
                })()}
                {(() => {
                  const first = sets[be.id]?.[0];
                  const side = fromUnit(parseDecimal(first?.parts ? first.parts[0].kg : first?.kg ?? ''));
                  const work = info.perSide ? totalFromSide(side, g.base) : null;
                  const warm = warmupSets(work, g.base, g.equipment);
                  if (!warm.length) return null;
                  const word = g.equipment === 'plate_loaded' ? 'Carro solo' : 'Barra sola';
                  return (
                    <View style={{ gap: 6 }}>
                      <PressableScale onPress={() => setWarmOpen((o) => ({ ...o, [be.id]: !o[be.id] }))} accessibilityRole="button"
                        accessibilityState={{ expanded: !!warmOpen[be.id] }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 }}>
                        <Icon name={warmOpen[be.id] ? 'arrowUp' : 'arrowDown'} color={colors.muted} />
                        <Body size={13} weight="semibold" color={colors.muted}>Series de aproximación ({warm.length})</Body>
                      </PressableScale>
                      {warmOpen[be.id] ? (
                        <View style={{ backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, gap: 4 }}>
                          {warm.map((w, k) => (
                            <Body key={k} size={14}>
                              {w.side ? `${fmtW(w.kg)} ${unit} (${fmtW(w.side)} por lado)` : word} × {w.reps}
                            </Body>
                          ))}
                          <Body size={12} color={colors.muted}>Antes de la primera serie, con poco descanso. No se anotan.</Body>
                        </View>
                      ) : null}
                    </View>
                  );
                })()}
                {prev?.length ? (
                  <Body size={13} color={colors.muted}>
                    Anterior: {prev.map((p) => (p.parts && p.parts.length > 1
                      ? p.parts.map((x) => formatSet(x.kg, x.reps)).join(' + ')
                      : info.perSide && p.weight_kg != null
                      ? `${fmtW(inputFromLog(p, g.equipment, g.base))}/lado × ${p.reps ?? '–'}`
                      : formatSet(p.weight_kg == null ? null : Number(p.weight_kg), p.reps))).join(' · ')}
                  </Body>
                ) : null}
                <Row style={{ paddingHorizontal: 4, gap: 8 }}>
                  <Label style={{ width: 32, letterSpacing: 0.5, textAlign: 'center' }}>N°</Label>
                  <Label style={{ width: 30, letterSpacing: 0.5, textAlign: 'center' }}>Obj</Label>
                  <Label style={{ flex: info.perSide ? 0.8 : 1 }}>Reps</Label>
                  {noWeight ? null : <Label style={{ flex: info.perSide ? 1.3 : 1 }}>{unitColumn(info.column, unit)}</Label>}
                  <View style={{ width: 44 }} />
                </Row>
                {(sets[be.id] ?? []).map((s, idx) => {
                  const segs = targetParts(be)[idx];
                  if (!s.parts || !segs) {
                    return (
                      <View key={idx} style={{ gap: 4 }}>
                        <SetRow n={idx + 1} state={s} target={be.reps[idx] || null}
                          total={info.perSide ? totalFromSide(fromUnit(parseDecimal(s.kg)), g.base) : null} noWeight={noWeight}
                          onReps={(reps) => update(be, idx, { reps })} onKg={(kg) => update(be, idx, { kg })}
                          onCommit={() => s.done && persist(be, idx, s)} onToggle={() => toggleDone(be, idx)} />
                        {askRir && s.done ? <RirPicker value={s.rir ?? null} onChange={(rir) => update(be, idx, { rir }, true)} /> : null}
                      </View>
                    );
                  }
                  // Serie compuesta: un renglón por tramo, un solo tilde para toda la serie.
                  return (
                    <View key={idx} style={{ gap: 4, borderRadius: radius.md, borderWidth: 2, borderColor: s.done ? colors.ink : colors.block, padding: 2 }}>
                      {s.parts.map((p, j) => (
                        <SetRow key={j} n={idx + 1} label={j === 0 ? `S${idx + 1}` : `+${j}`} check={j === 0}
                          state={{ reps: p.reps, kg: p.kg, done: s.done }} target={segs[j] ?? null}
                          total={info.perSide ? totalFromSide(fromUnit(parseDecimal(p.kg)), g.base) : null} noWeight={noWeight}
                          onReps={(reps) => updatePart(be, idx, j, { reps })} onKg={(kg) => updatePart(be, idx, j, { kg })}
                          onCommit={() => s.done && persist(be, idx, s)} onToggle={() => toggleDone(be, idx)} />
                      ))}
                      {askRir && s.done ? <RirPicker value={s.rir ?? null} onChange={(rir) => update(be, idx, { rir }, true)} /> : null}
                      <Body size={12} color={colors.muted} style={{ paddingHorizontal: 8, paddingBottom: 4 }}>
                        {segs.length} tramos sin descanso{noWeight ? '' : ': anotá el peso de cada uno (en un drop set, el segundo va más liviano)'}.
                      </Body>
                    </View>
                  );
                })}
                <ExerciseSummary item={be} sets={sets[be.id] ?? []} />
              </View>
            }
          />
        );
      })}

      <View style={{ gap: 8 }}>
        <Field label="Notas del entrenamiento" value={notes} onChangeText={setNotes} onEndEditing={() => saveNotes()} multiline style={{ minHeight: 72 }}
          placeholder="Cómo te sentiste, molestias, cambios de máquina…" />
        <Row style={{ gap: 6, flexWrap: 'wrap' }}>
          {QUICK_NOTES.map((t) => (
            <PressableScale key={t} onPress={() => addQuickNote(t)} accessibilityLabel={`Agregar nota: ${t}`}
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.block }}>
              <Body size={13} weight="semibold">{t}</Body>
            </PressableScale>
          ))}
        </Row>
      </View>
      <Button title="Terminar entrenamiento" icon="check" variant="ink" onPress={finish} />
      {(() => {
        const be = items.find((x) => x.id === plateFor);
        if (!be) return null;
        const g = gear[be.exercise_id];
        const idx = nextIndex(be);
        const st = sets[be.id]?.[idx];
        const side = fromUnit(parseDecimal(st?.parts ? st.parts[0].kg : st?.kg ?? ''));
        return (
          <PlateCalculator visible base={g.base} baseWord={g.equipment === 'plate_loaded' ? 'carro' : 'barra'}
            initialTotal={side != null ? totalFromSide(side, g.base) : null} onClose={() => setPlateFor(null)}
            onUse={(v) => (st?.parts ? updatePart(be, idx, 0, { kg: fmtW(v) }) : update(be, idx, { kg: fmtW(v) }))} />
        );
      })()}
      {(() => {
        const be = items.find((x) => x.id === swapFor);
        return (
          <SwapExercise visible={!!be} current={be?.exercise.name ?? ''} onClose={() => setSwapFor(null)}
            onPick={(ex, also) => swapExercise(be!, ex, also)} />
        );
      })()}
      {restEndsAt ? <View style={{ height: 96 }} /> : null}
    </Screen>
    <RestTimer endsAt={restEndsAt} onChange={changeRest} />
    {watchPrefs.keepAwake ? <KeepAwake /> : null}
    </View>
  );
}

/** Reps hechas contra las pedidas, contando solo las series marcadas. */
function ExerciseSummary({ item, sets }: { item: BlockExercise; sets: SetState[] }) {
  const { colors } = useTheme();
  const done = sets.map((s, i) => ({ s, target: item.reps[i] || null })).filter((x) => x.s.done);
  if (done.length === 0 || done.some((x) => x.target == null)) return null;
  const reps = done.reduce((a, x) => a + repsOf(x.s), 0);
  const target = done.reduce((a, x) => a + (x.target ?? 0), 0);
  const diff = reps - target;
  const color = diff > 0 ? colors.data : diff < 0 ? colors.danger : colors.muted;
  return (
    <Row style={{ justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 2 }}>
      <Body size={13} color={colors.muted}>
        {done.length} de {sets.length} series · {reps} de {target} reps
      </Body>
      <Body size={13} weight="bold" color={color}>
        {diff === 0 ? 'Justo el objetivo' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'rep' : 'reps'}`}
      </Body>
    </Row>
  );
}

/** ¿Cuántas reps te quedaban? 0 = al fallo, 4 = cuatro o más. */
function RirPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, flexWrap: 'wrap' }} accessibilityRole="radiogroup">
      <Body size={12} weight="semibold" color={colors.muted}>Reps en reserva</Body>
      {[0, 1, 2, 3, 4].map((v) => {
        const on = value === v;
        return (
          <PressableScale key={v} accessibilityRole="radio" accessibilityState={{ selected: on }}
            accessibilityLabel={v === 0 ? 'Al fallo' : v === 4 ? 'Cuatro o más en reserva' : `${v} en reserva`}
            onPress={() => onChange(on ? null : v)}
            style={{ minWidth: 34, height: 30, paddingHorizontal: 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.accent : colors.block }}>
            <Body size={13} weight="bold" color={on ? colors.onAccent : colors.ink}>{v === 4 ? '4+' : v}</Body>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** Lo que se muestra en el campo de peso de un tramo guardado. */
function partInput(p: SetPart, equipment: Equipment, base: number) {
  if (!EQUIPMENT[equipment].perSide) return p.kg;
  if (p.side != null) return Number(p.side);
  return sideFromTotal(p.kg, base);
}

/** Lo que se muestra en el campo de peso a partir de una serie guardada. */
function inputFromLog(log: SetLog, equipment: Equipment, base: number) {
  const total = log.weight_kg == null ? null : Number(log.weight_kg);
  if (!EQUIPMENT[equipment].perSide) return total;
  if (log.side_kg != null) return Number(log.side_kg);
  return sideFromTotal(total, log.base_kg != null ? Number(log.base_kg) : base);
}

function SetRow({ n, label, check = true, state, target, total, noWeight, onReps, onKg, onToggle, onCommit }: {
  n: number; label?: string; check?: boolean; state: SetState; target: number | null; total: number | null; noWeight: boolean;
  onReps: (v: string) => void; onKg: (v: string) => void; onToggle: () => void; onCommit: () => void;
}) {
  const { colors } = useTheme();
  const fg = state.done ? colors.bg : colors.ink;
  const diff = repsDiff(Number(state.reps) || null, target);
  const input = {
    flex: 1, minWidth: 0, height: 44, borderRadius: radius.sm, paddingHorizontal: 12, fontFamily: fonts.semibold, fontSize: 17,
    color: fg, backgroundColor: state.done ? 'transparent' : colors.block,
  } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 4, borderRadius: radius.md, backgroundColor: state.done ? colors.ink : colors.bg }}>
      <Body weight="bold" color={fg} style={{ width: 32, textAlign: 'center' }}>{label ?? `S${n}`}</Body>
      <View style={{ width: 30 }} accessible accessibilityLabel={target ? `Objetivo ${target} repeticiones` : 'Sin objetivo'}>
        <Body weight="semibold" color={state.done ? colors.bg : colors.muted} style={{ textAlign: 'center' }}>{target ?? '–'}</Body>
      </View>
      <View style={{ flex: total != null ? 0.8 : 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' }}>
        <TextInput value={state.reps} onChangeText={onReps} onEndEditing={onCommit} keyboardType="number-pad" accessibilityLabel={`Repeticiones hechas serie ${n}`}
          style={input} placeholderTextColor={colors.muted} placeholder={target ? String(target) : '—'} />
        {state.done && diff != null && diff !== 0 ? (
          <View style={{ position: 'absolute', right: 4 }} pointerEvents="none">
            <DiffPill d={diff} />
          </View>
        ) : null}
      </View>
      {noWeight ? null : <View style={{ flex: total != null ? 1.3 : 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' }}>
        <TextInput value={state.kg} onChangeText={onKg} onEndEditing={onCommit} keyboardType="decimal-pad"
          accessibilityLabel={total != null ? `Peso por lado serie ${n}, total ${fmtW(total)}` : `Peso serie ${n}`}
          style={[input, total != null && { paddingRight: 44, paddingHorizontal: 10 }]} placeholderTextColor={colors.muted} placeholder="—" />
        {total != null ? (
          <View style={{ position: 'absolute', right: 6, alignItems: 'flex-end' }} pointerEvents="none">
            <Body size={10} weight="semibold" color={state.done ? colors.bg : colors.muted} style={{ lineHeight: 12 }}>total</Body>
            <Body size={13} weight="bold" color={state.done ? colors.bg : colors.muted} style={{ lineHeight: 15 }}>{fmtW(total)}</Body>
          </View>
        ) : null}
      </View>}
      {check ? <PressableScale accessibilityRole="checkbox" accessibilityState={{ checked: state.done }} accessibilityLabel={`Serie ${n} hecha`} onPress={onToggle}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: state.done ? colors.accent : colors.block }}>
        <Icon name="check" color={state.done ? colors.onAccent : colors.muted} strokeWidth={2.5} />
      </PressableScale> : <View style={{ width: 44 }} />}
    </View>
  );
}
