import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  canResume, closeSession, deleteSession, deleteSetLog, getSessionDetail, updateSetLog,
  type DetailSet, type ExerciseInSession, type SessionDetail,
} from '@/lib/history';
import { fromUnit, toUnit, useUnit } from '@/lib/units';
import { formatDuration, formatInt, formatKg, parseDecimal } from '@/lib/text';
import { Body, Button, Card, Display, ErrorBox, Field, IconButton, Label, Loading, PressableScale, Row, Screen } from '@/components/ui';
import { DiffPill } from '@/components/DiffPill';
import { HeartCard } from '@/components/HeartCard';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import type { SetPart } from '@/lib/types';

const longDate = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
};

/** Detalle de un entrenamiento: cada ejercicio con sus series, pesos y la comparación con la vez anterior. */
export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const unit = useUnit();
  const q = useQuery({ queryKey: ['session', id], queryFn: () => getSessionDetail(id) });
  const [editing, setEditing] = useState<string | null>(null);

  const refresh = async () => {
    await q.refetch();
    void qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== 'session' });
  };

  if (q.isLoading) return <Loading />;
  const d = q.data;

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {d ? (
        <>
          <View style={{ gap: 4 }}>
            <Label>{longDate(d.started_at)}</Label>
            <Display size={36}>{d.blockName}</Display>
            {d.routineName ? <Body color={colors.muted}>{d.routineName}</Body> : null}
          </View>

          {!d.finished_at ? <OpenBanner d={d} onChanged={refresh} /> : null}
          <Summary d={d} unit={unit} />
          <HeartCard start={d.started_at} end={d.finished_at} />

          {d.notes ? (
            <Card style={{ gap: 6 }}>
              <Label>Notas</Label>
              <Body>{d.notes}</Body>
            </Card>
          ) : null}

          {d.exercises.length === 0 ? (
            <Body color={colors.muted}>Este entrenamiento no tiene series marcadas como hechas.</Body>
          ) : null}
          {d.exercises.map((e) => (
            <ExerciseBlock key={e.exerciseId} e={e} unit={unit} editing={editing} setEditing={setEditing} onChanged={refresh} />
          ))}

          <Button title="Borrar este entrenamiento" variant="danger" size="md" icon="trash"
            onPress={() => Alert.alert('Borrar entrenamiento', 'Se borran todas sus series y deja de contar en tu progreso. No se puede deshacer.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Borrar', style: 'destructive', onPress: async () => {
                  try {
                    await deleteSession(d.id, d.block_id);
                    await qc.invalidateQueries();
                    router.back();
                  } catch (e) {
                    Alert.alert('No se pudo borrar', e instanceof Error ? e.message : String(e));
                  }
                },
              },
            ])} />
        </>
      ) : null}
    </Screen>
  );
}

function OpenBanner({ d, onChanged }: { d: SessionDetail; onChanged: () => void }) {
  const { colors } = useTheme();
  const resumable = d.block_id && canResume(d.started_at);
  const lastSet = d.exercises.flatMap((e) => e.sets).map((s) => s.created_at).sort().at(-1) ?? null;
  return (
    <Card style={{ gap: 10, borderWidth: 1.5, borderColor: colors.accent }}>
      <Body weight="semibold">Este entrenamiento quedó sin terminar.</Body>
      <Body size={14} color={colors.muted}>
        {resumable ? 'Podés retomarlo donde lo dejaste o darlo por terminado.' : 'Ya pasaron más de 12 horas: podés darlo por terminado a la hora de tu última serie.'}
      </Body>
      {resumable ? <Button title="Retomar" icon="play" size="md" onPress={() => router.replace(`/workout/${d.block_id}`)} /> : null}
      <Button title="Darlo por terminado" variant="soft" size="md"
        onPress={async () => {
          try { await closeSession(d.id, lastSet, d.started_at); onChanged(); } catch (e) { Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e)); }
        }} />
    </Card>
  );
}

function Summary({ d, unit }: { d: SessionDetail; unit: string }) {
  const { colors } = useTheme();
  const vol = toUnit(d.volume) ?? 0;
  const prevVol = d.previous ? toUnit(d.previous.volume) ?? 0 : null;
  const pct = prevVol ? Math.round(((vol - prevVol) / prevVol) * 100) : null;
  const stat = (value: string, label: string) => (
    <View style={{ flex: 1, gap: 2 }}>
      <Display size={24}>{value}</Display>
      <Body size={12} weight="semibold" color={colors.muted}>{label}</Body>
    </View>
  );
  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ gap: 12 }}>
        {stat(formatDuration(d.durationMin) ?? '—', 'duración')}
        {stat(String(d.sets), d.sets === 1 ? 'serie' : 'series')}
        {stat(formatInt(vol), `${unit} de volumen`)}
      </Row>
      {pct != null ? (
        <Body size={13} color={pct > 0 ? colors.data : pct < 0 ? colors.danger : colors.muted}>
          {pct === 0 ? 'Mismo volumen' : `${pct > 0 ? '+' : ''}${pct}% de volumen`} que la vez anterior de {d.blockName} ({new Date(d.previous!.started_at).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}).
        </Body>
      ) : null}
    </Card>
  );
}

function ExerciseBlock({ e, unit, editing, setEditing, onChanged }: {
  e: ExerciseInSession; unit: string; editing: string | null; setEditing: (id: string | null) => void; onChanged: () => void;
}) {
  const { colors } = useTheme();
  const best = toUnit(e.bestKg) ?? 0;
  const prevBest = e.previous ? toUnit(e.previous.bestKg) ?? 0 : null;
  const diff = prevBest != null && best ? Math.round((best - prevBest) * 100) / 100 : null;
  const repsDiff = !best && e.previous ? e.totalReps - e.previous.totalReps : null;
  return (
    <Card style={{ gap: 10 }}>
      <PressableScale accessibilityRole="button" accessibilityLabel={`Progreso de ${e.name}`}
        onPress={() => router.push(`/progress/${e.exerciseId}`)}>
        <Row style={{ justifyContent: 'space-between', gap: 8 }}>
          <Display size={20} numberOfLines={2} style={{ flex: 1 }}>{e.name}</Display>
          <Icon name="chevronRight" color={colors.muted} size={18} />
        </Row>
      </PressableScale>
      <Body size={13} color={colors.muted}>
        {best ? `Mejor serie ${formatKg(best)} ${unit}` : `${e.totalReps} reps en total`}
        {repsDiff != null ? (repsDiff === 0 ? ' · igual que la anterior' : ` · ${repsDiff > 0 ? '+' : '−'}${Math.abs(repsDiff)} reps vs. la anterior`) : ''}
        {diff != null && diff !== 0 ? ` · ${diff > 0 ? '+' : '−'}${formatKg(Math.abs(diff))} ${unit} vs. la anterior` : diff === 0 ? ' · igual que la anterior' : ''}
      </Body>
      <View style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.bg }}>
        {e.sets.map((s, i) => (
          <View key={s.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
            <SetRow s={s} unit={unit} open={editing === s.id} onPress={() => setEditing(editing === s.id ? null : s.id)} />
            {editing === s.id ? <SetEditor s={s} unit={unit} onDone={() => { setEditing(null); onChanged(); }} /> : null}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** "10 reps × 60 kg", o "10 reps" si la serie no lleva peso. */
function repsAndWeight(reps: number | null | undefined, kg: number | null | undefined, unit: string) {
  return `${reps ?? '–'} reps${kg ? ` × ${formatKg(toUnit(kg))} ${unit}` : ''}`;
}

function SetRow({ s, unit, open, onPress }: { s: DetailSet; unit: string; open: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const compound = s.parts && s.parts.length > 1;
  const main = compound
    ? s.parts!.map((p) => repsAndWeight(p.reps, p.kg, unit)).join('  +  ')
    : repsAndWeight(s.reps, s.weight_kg, unit);
  const extra = [
    s.side_kg != null ? `${formatKg(toUnit(s.side_kg))} ${unit} por lado` : null,
    s.target_reps ? `objetivo ${s.target_reps}` : null,
    s.rir != null ? `RIR ${s.rir}` : null,
  ].filter(Boolean).join(' · ');
  const d = s.target_reps && s.reps != null && !compound ? s.reps - s.target_reps : null;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`Serie ${s.set_number}: ${main}. Tocá para corregir`} onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 }}>
      <Body weight="bold" color={colors.muted} style={{ width: 18 }}>{s.set_number}</Body>
      <View style={{ flex: 1, gap: 2 }}>
        <Body weight="semibold">{main}</Body>
        {extra ? <Body size={12} color={colors.muted}>{extra}</Body> : null}
      </View>
      <DiffPill d={d} bg={colors.block} />
      <Icon name={open ? 'x' : 'edit'} color={colors.muted} size={16} />
    </PressableScale>
  );
}

function SetEditor({ s, unit, onDone }: { s: DetailSet; unit: string; onDone: () => void }) {
  const { colors } = useTheme();
  const compound = !!(s.parts && s.parts.length > 1);
  const fmt = (kg: number | null | undefined) => (kg == null ? '' : formatKg(toUnit(kg)));
  const [reps, setReps] = useState(String(s.reps ?? ''));
  const [kg, setKg] = useState(fmt(s.weight_kg));
  const [parts, setParts] = useState((s.parts ?? []).map((p) => ({ reps: String(p.reps ?? ''), kg: fmt(p.kg) })));
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      if (compound) {
        const next: SetPart[] = parts.map((p, i) => ({ ...s.parts![i], reps: Number(p.reps) || 0, kg: fromUnit(parseDecimal(p.kg)), side: null }));
        await updateSetLog(s, {
          reps: next.reduce((a, p) => a + (p.reps ?? 0), 0),
          weightKg: Math.max(0, ...next.map((p) => p.kg ?? 0)) || null,
          parts: next,
        });
      } else {
        await updateSetLog(s, { reps: reps.trim() ? Number(reps) : null, weightKg: fromUnit(parseDecimal(kg)) });
      }
      onDone();
    } catch (e) {
      Alert.alert('No se guardó', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    Alert.alert(`Borrar la serie ${s.set_number}`, 'Deja de contar en tu progreso.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar', style: 'destructive', onPress: async () => {
          try { await deleteSetLog(s.id); onDone(); } catch (e) { Alert.alert('No se pudo borrar', e instanceof Error ? e.message : String(e)); }
        },
      },
    ]);
  }

  return (
    <View style={{ padding: 14, paddingTop: 0, gap: 10 }}>
      {compound ? parts.map((p, i) => (
        <Row key={i} style={{ gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label={`Tramo ${i + 1} · reps`} value={p.reps} keyboardType="number-pad"
              onChangeText={(v) => setParts((all) => all.map((x, j) => (j === i ? { ...x, reps: v } : x)))} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`Peso total (${unit})`} value={p.kg} keyboardType="decimal-pad"
              onChangeText={(v) => setParts((all) => all.map((x, j) => (j === i ? { ...x, kg: v } : x)))} />
          </View>
        </Row>
      )) : (
        <Row style={{ gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label={`Peso total (${unit})`} value={kg} onChangeText={setKg} keyboardType="decimal-pad" /></View>
        </Row>
      )}
      {s.side_kg != null ? <Body size={12} color={colors.muted}>Con barra o discos, el peso por lado se recalcula solo.</Body> : null}
      <Row style={{ gap: 10 }}>
        <Button title="Borrar serie" variant="danger" size="md" style={{ flex: 1 }} onPress={remove} />
        <Button title="Guardar" variant="ink" size="md" style={{ flex: 1 }} loading={busy} onPress={save} />
      </Row>
    </View>
  );
}
