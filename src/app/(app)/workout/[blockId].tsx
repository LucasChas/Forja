import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import {
  finishSession, getBlock, lastSetsByExercise, openSessionForBlock, sessionSets, setExerciseEquipment, startSession, upsertSet,
} from '@/lib/api';
import { EQUIPMENT, baseOf, equipmentOf, sideFromTotal, totalFromSide, type Equipment } from '@/lib/equipment';
import { EquipmentPicker } from '@/components/EquipmentPicker';
import { formatKg, formatSet, parseDecimal } from '@/lib/text';
import { repsDiff } from '@/lib/stats';
import { Body, Button, Display, ErrorBox, IconButton, Label, Loading, PressableScale, Row, Screen } from '@/components/ui';
import { ExerciseCard } from '@/components/ExerciseCard';
import { RestTimer } from '@/components/RestTimer';
import { Icon } from '@/components/Icon';
import { DiffPill } from '@/components/DiffPill';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts, radius } from '@/lib/theme';
import type { BlockExercise, SetLog } from '@/lib/types';

/** kg es lo que se escribe: el peso por lado con barra o discos, o el peso directo en los demás casos. */
type SetState = { reps: string; kg: string; done: boolean };
type Gear = { equipment: Equipment; base: number };
const REST_SECONDS = 90;
const restDeadline = () => Date.now() + REST_SECONDS * 1000;

export default function Workout() {
  const { blockId } = useLocalSearchParams<{ blockId: string }>();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const block = useQuery({ queryKey: ['block', blockId], queryFn: () => getBlock(blockId) });
  const sessionId = useRef<string | null>(null);
  const [sets, setSets] = useState<Record<string, SetState[]>>({});
  const [previous, setPrevious] = useState<Record<string, SetLog[]>>({});
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [gear, setGear] = useState<Record<string, Gear>>({});
  const [picking, setPicking] = useState<string | null>(null);

  // Precarga: sesión abierta (si se retoma) y últimos pesos de cada ejercicio.
  useEffect(() => {
    if (!block.data) return;
    (async () => {
      const items = block.data.block_exercises;
      const open = await openSessionForBlock(blockId).catch(() => null);
      sessionId.current = open?.id ?? null;
      const [prev, current] = await Promise.all([
        lastSetsByExercise(items.map((i) => i.exercise_id), open?.id).catch(() => ({})),
        open ? sessionSets(open.id).catch(() => [] as SetLog[]) : Promise.resolve([] as SetLog[]),
      ]);
      setPrevious(prev);
      const init: Record<string, SetState[]> = {};
      const g: Record<string, Gear> = {};
      for (const be of items) {
        const eq = equipmentOf(be.exercise);
        const base = baseOf(be.exercise);
        g[be.exercise_id] = { equipment: eq, base };
        init[be.id] = be.reps.map((target, i) => {
          const saved = current.find((s) => s.block_exercise_id === be.id && s.set_number === i + 1);
          const last = (prev as Record<string, SetLog[]>)[be.exercise_id]?.[i] ?? (prev as Record<string, SetLog[]>)[be.exercise_id]?.at(-1);
          const from = saved?.weight_kg != null ? saved : last?.weight_kg != null ? last : null;
          return {
            reps: String(saved?.reps ?? (target || '')),
            kg: from ? formatKg(inputFromLog(from, eq, base)) : '',
            done: saved?.done ?? false,
          };
        });
      }
      setGear(g);
      setSets(init);
      setReady(true);
    })();
  }, [block.data, blockId]);

  const ensureSession = useCallback(async () => {
    if (!sessionId.current) {
      const s = await startSession(block.data!.routine_id, blockId);
      sessionId.current = s.id;
    }
    return sessionId.current;
  }, [block.data, blockId]);

  async function persist(be: BlockExercise, index: number, next: SetState) {
    try {
      const sid = await ensureSession();
      const { equipment, base } = gear[be.exercise_id] ?? { equipment: equipmentOf(be.exercise), base: baseOf(be.exercise) };
      const value = parseDecimal(next.kg);
      const perSide = EQUIPMENT[equipment].perSide;
      await upsertSet({
        sessionId: sid, blockExerciseId: be.id, exerciseId: be.exercise_id, setNumber: index + 1,
        reps: Number(next.reps) || null, targetReps: be.reps[index] || null,
        weightKg: perSide ? totalFromSide(value, base) : value,
        sideKg: perSide ? value : null, baseKg: perSide ? base : null,
        done: next.done,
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

  /** Cambia el tipo de carga: convierte lo escrito para que el total no cambie y lo guarda en el ejercicio. */
  async function changeGear(be: BlockExercise, equipment: Equipment, base: number | null) {
    const prevGear = gear[be.exercise_id];
    const next: Gear = { equipment, base: base ?? 0 };
    const wasSide = EQUIPMENT[prevGear.equipment].perSide, isSide = EQUIPMENT[equipment].perSide;
    if (wasSide !== isSide) {
      const convert = (kg: string) => {
        const v = parseDecimal(kg);
        if (v == null) return kg;
        return formatKg(isSide ? sideFromTotal(v, next.base) : totalFromSide(v, prevGear.base));
      };
      setSets((all) => {
        const out = { ...all };
        for (const item of block.data!.block_exercises.filter((x) => x.exercise_id === be.exercise_id)) {
          out[item.id] = (all[item.id] ?? []).map((st) => ({ ...st, kg: convert(st.kg) }));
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

  function toggleDone(be: BlockExercise, index: number) {
    const cur = sets[be.id][index];
    const done = !cur.done;
    Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    update(be, index, { done }, true);
    if (done) setRestEndsAt(restDeadline());
  }

  async function finish() {
    const doneCount = Object.values(sets).flat().filter((s) => s.done).length;
    if (doneCount === 0) return router.back();
    if (sessionId.current) await finishSession(sessionId.current).catch(() => {});
    await qc.invalidateQueries();
    Alert.alert('¡Entrenamiento guardado!', `Registraste ${doneCount} series.`);
    router.back();
  }

  if (block.isLoading || (block.data && !ready)) return <Loading />;
  if (block.error || !block.data) return <Screen><ErrorBox error={block.error ?? 'Bloque no encontrado'} onRetry={block.refetch} /></Screen>;

  const all = Object.values(sets).flat();
  const progress = all.length ? all.filter((s) => s.done).length / all.length : 0;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevronLeft" label="Salir (lo registrado queda guardado)" onPress={() => router.back()} />
        <Label>{Math.round(progress * 100)}% completado</Label>
      </Row>
      <Display size={40}>{block.data.name}</Display>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.block, overflow: 'hidden' }}>
        <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: colors.data }} />
      </View>

      <RestTimer endsAt={restEndsAt} onChange={setRestEndsAt} />
      <Body size={13} color={colors.muted}>
        Las reps vienen cargadas con el objetivo. Si hiciste otra cantidad, cambiala y marcá la serie: vas a ver cuántas hiciste de más o de menos.
      </Body>

      {block.data.block_exercises.map((be, i) => {
        const prev = previous[be.exercise_id];
        const g = gear[be.exercise_id] ?? { equipment: equipmentOf(be.exercise), base: baseOf(be.exercise) };
        const info = EQUIPMENT[g.equipment];
        const open = picking === be.id;
        return (
          <ExerciseCard key={be.id} item={be} index={i}
            footer={
              <View style={{ gap: 8 }}>
                <PressableScale accessibilityRole="button" accessibilityState={{ expanded: open }}
                  accessibilityLabel={`Tipo de carga: ${info.label}${info.perSide ? `, ${info.baseLabel?.toLowerCase()} ${formatKg(g.base)} kilos` : ''}. Cambiar`}
                  onPress={() => setPicking(open ? null : be.id)}
                  style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: open ? colors.ink : colors.bg, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
                  <Body size={13} weight="bold" color={open ? colors.bg : colors.ink}>
                    {g.equipment === 'barbell' ? `Barra de ${formatKg(g.base)} kg`
                      : g.equipment === 'plate_loaded' && g.base > 0 ? `${info.label} · carro ${formatKg(g.base)} kg` : info.label}
                  </Body>
                  <Icon name={open ? 'check' : 'edit'} size={14} color={open ? colors.bg : colors.muted} />
                </PressableScale>
                {open ? (
                  <View style={{ backgroundColor: colors.bg, borderRadius: radius.lg, padding: 14 }}>
                    <EquipmentPicker equipment={g.equipment} base={g.base} onChange={(eq, base) => changeGear(be, eq, base)} />
                  </View>
                ) : null}
                {prev?.length ? (
                  <Body size={13} color={colors.muted}>
                    Anterior: {prev.map((p) => (info.perSide && p.weight_kg != null
                      ? `${formatKg(inputFromLog(p, g.equipment, g.base))}/lado × ${p.reps ?? '–'}`
                      : formatSet(p.weight_kg == null ? null : Number(p.weight_kg), p.reps))).join(' · ')}
                  </Body>
                ) : null}
                <Row style={{ paddingHorizontal: 4, gap: 8 }}>
                  <Label style={{ width: 32, letterSpacing: 0.5, textAlign: 'center' }}>N°</Label>
                  <Label style={{ width: 30, letterSpacing: 0.5, textAlign: 'center' }}>Obj</Label>
                  <Label style={{ flex: info.perSide ? 0.8 : 1 }}>Reps</Label>
                  <Label style={{ flex: info.perSide ? 1.3 : 1 }}>{info.column}</Label>
                  <View style={{ width: 44 }} />
                </Row>
                {(sets[be.id] ?? []).map((s, idx) => (
                  <SetRow key={idx} n={idx + 1} state={s} target={be.reps[idx] || null}
                    total={info.perSide ? totalFromSide(parseDecimal(s.kg), g.base) : null}
                    onReps={(reps) => update(be, idx, { reps })} onKg={(kg) => update(be, idx, { kg })}
                    onCommit={() => s.done && persist(be, idx, s)} onToggle={() => toggleDone(be, idx)} />
                ))}
                <ExerciseSummary item={be} sets={sets[be.id] ?? []} />
              </View>
            }
          />
        );
      })}

      <Button title="Terminar entrenamiento" icon="check" variant="ink" onPress={finish} />
    </Screen>
  );
}

/** Reps hechas contra las pedidas, contando solo las series marcadas. */
function ExerciseSummary({ item, sets }: { item: BlockExercise; sets: SetState[] }) {
  const { colors } = useTheme();
  const done = sets.map((s, i) => ({ s, target: item.reps[i] || null })).filter((x) => x.s.done);
  if (done.length === 0 || done.some((x) => x.target == null)) return null;
  const reps = done.reduce((a, x) => a + (Number(x.s.reps) || 0), 0);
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

/** Lo que se muestra en el campo de peso a partir de una serie guardada. */
function inputFromLog(log: SetLog, equipment: Equipment, base: number) {
  const total = log.weight_kg == null ? null : Number(log.weight_kg);
  if (!EQUIPMENT[equipment].perSide) return total;
  if (log.side_kg != null) return Number(log.side_kg);
  return sideFromTotal(total, log.base_kg != null ? Number(log.base_kg) : base);
}

function SetRow({ n, state, target, total, onReps, onKg, onToggle, onCommit }: {
  n: number; state: SetState; target: number | null; total: number | null; onReps: (v: string) => void; onKg: (v: string) => void; onToggle: () => void; onCommit: () => void;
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
      <Body weight="bold" color={fg} style={{ width: 32, textAlign: 'center' }}>S{n}</Body>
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
      <View style={{ flex: total != null ? 1.3 : 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' }}>
        <TextInput value={state.kg} onChangeText={onKg} onEndEditing={onCommit} keyboardType="decimal-pad"
          accessibilityLabel={total != null ? `Kilos por lado serie ${n}, total ${formatKg(total)}` : `Kilos serie ${n}`}
          style={[input, total != null && { paddingRight: 58 }]} placeholderTextColor={colors.muted} placeholder="—" />
        {total != null ? (
          <View style={{ position: 'absolute', right: 8, alignItems: 'flex-end' }} pointerEvents="none">
            <Body size={10} weight="semibold" color={state.done ? colors.bg : colors.muted} style={{ lineHeight: 12 }}>total</Body>
            <Body size={13} weight="bold" color={state.done ? colors.bg : colors.muted} style={{ lineHeight: 15 }}>{formatKg(total)}</Body>
          </View>
        ) : null}
      </View>
      <PressableScale accessibilityRole="checkbox" accessibilityState={{ checked: state.done }} accessibilityLabel={`Serie ${n} hecha`} onPress={onToggle}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: state.done ? colors.accent : colors.block }}>
        <Icon name="check" color={state.done ? colors.onAccent : colors.muted} strokeWidth={2.5} />
      </PressableScale>
    </View>
  );
}
