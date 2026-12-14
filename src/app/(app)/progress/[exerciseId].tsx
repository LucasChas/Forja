import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { exerciseProgress } from '@/lib/api';
import {
  METRIC_LABEL, formatDelta, formatMetric, metricsFor, records, repsDiff, type ExerciseSession, type Metric,
} from '@/lib/stats';
import { formatDuration, formatSet, shortDate } from '@/lib/text';
import { fmtW, toUnit, useUnit } from '@/lib/units';
import { Body, Card, Display, ErrorBox, IconButton, Label, Loading, PillTabs, Row, Screen } from '@/components/ui';
import { ProgressChart } from '@/components/ProgressChart';
import { DiffPill } from '@/components/DiffPill';
import { equipmentOf } from '@/lib/equipment';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, space } from '@/lib/theme';

const HELP: Partial<Record<Metric, string>> = {
  e1rm: 'El peso que podrías levantar una sola vez, estimado con el peso y las reps de cada serie (fórmula de Epley). Sirve para comparar series pesadas de pocas reps con series livianas de muchas.',
  volume: 'Kilos × repeticiones de todas las series de la sesión.',
  maxKg: 'La serie más pesada de cada sesión, sin importar cuántas reps hiciste.',
  maxReps: 'La serie con más repeticiones de cada sesión.',
  totalReps: 'La suma de las repeticiones de todas las series.',
};

export default function ExerciseProgress() {
  useUnit(); // se vuelve a dibujar si cambiás kg/lb
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['progress', exerciseId], queryFn: () => exerciseProgress(exerciseId) });
  const [picked, setMetric] = useState<Metric | null>(null);

  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <Screen><ErrorBox error={q.error ?? 'Sin datos'} onRetry={q.refetch} /></Screen>;

  const { exercise, sessions, bodyweight } = q.data;
  const options = metricsFor(sessions);
  const metric = picked && options.includes(picked) ? picked : options[0];
  const values = sessions.map((s) => s[metric]);
  const isWeight = metric === 'maxKg' || metric === 'e1rm' || metric === 'volume'; // el gráfico muestra la unidad elegida
  const last = values.at(-1) ?? 0, best = Math.max(0, ...values), first = values[0] ?? 0;
  const recordDates = new Set(records(exercise.id, sessions).map((r) => r.date));
  const lastSession = sessions.at(-1);

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <View style={{ gap: 4 }}>
        <Display size={34}>{exercise.name}</Display>
        {bodyweight ? <Body color={colors.muted}>Sin peso cargado: se mide por repeticiones.</Body> : null}
      </View>

      {sessions.length === 0 ? (
        <Card><Body color={colors.muted}>Todavía no hay series completadas de este ejercicio.</Body></Card>
      ) : (
        <>
          <PillTabs<Metric> items={options.map((m) => ({ key: m, label: METRIC_LABEL[m] }))} value={metric} onChange={setMetric} />

          <Row style={{ alignItems: 'stretch' }}>
            {[
              { label: 'Última', value: formatMetric(metric, last), color: colors.ink, note: shortDate(sessions.at(-1)!.date) },
              { label: 'Mejor', value: formatMetric(metric, best), color: colors.ink, note: shortDate(sessions[values.indexOf(best)].date) },
              { label: 'Cambio', value: formatDelta(metric, last - first), color: last - first < 0 ? colors.danger : colors.data, note: `desde ${new Date(sessions[0].date).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}` },
            ].map((s) => (
              <Card key={s.label} style={{ flex: 1, padding: 14, gap: 2 }}>
                <Label>{s.label}</Label>
                <Display size={20} color={s.color} numberOfLines={1}>{s.value}</Display>
                <Body size={11} color={colors.muted} numberOfLines={1}>{s.note}</Body>
              </Card>
            ))}
          </Row>

          <Card>
            <Label>{METRIC_LABEL[metric]} por sesión</Label>
            <ProgressChart
              points={sessions.map((s) => ({ date: s.date, value: isWeight ? toUnit(s[metric])! : s[metric], highlight: recordDates.has(s.date) }))}
              label={`${METRIC_LABEL[metric]}: de ${formatMetric(metric, first)} a ${formatMetric(metric, last)} en ${sessions.length} sesiones`} />
            <Row style={{ gap: 14 }}>
              <Legend color={colors.data} text="Sesión" />
              <Legend color={colors.accent} text="Récord" />
            </Row>
            {HELP[metric] ? <Body size={13} color={colors.muted}>{HELP[metric]}</Body> : null}
          </Card>

          {lastSession ? <RepsVsTarget session={lastSession} /> : null}

          <View style={{ gap: space.sm }}>
            <Label style={{ paddingHorizontal: 4 }}>Historial</Label>
            {[...sessions].reverse().map((s) => (
              <SessionCard key={s.sessionId} s={s} record={recordDates.has(s.date)} bodyweight={bodyweight}
                baseWord={equipmentOf(exercise) === 'plate_loaded' ? 'carro' : 'barra'} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  const { colors } = useTheme();
  return (
    <Row style={{ gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Body size={12} color={colors.muted}>{text}</Body>
    </Row>
  );
}

/** Resumen de reps hechas contra las pedidas en la última sesión. */
function RepsVsTarget({ session }: { session: ExerciseSession }) {
  const { colors } = useTheme();
  if (session.targetReps == null) return null;
  const diff = session.totalReps - session.targetReps;
  const color = diff > 0 ? colors.data : diff < 0 ? colors.danger : colors.ink;
  const missed = session.sets.filter((x) => (repsDiff(x.reps, x.target) ?? 0) < 0).length;
  const over = session.sets.filter((x) => (repsDiff(x.reps, x.target) ?? 0) > 0).length;
  return (
    <Card>
      <Label>Reps de la última sesión</Label>
      <Row style={{ alignItems: 'baseline', gap: 6 }}>
        <Display size={32} color={color}>{session.totalReps}</Display>
        <Display size={18} color={colors.muted}>de {session.targetReps} objetivo</Display>
      </Row>
      <Body size={14} color={colors.muted}>
        {diff === 0 ? 'Hiciste justo lo que pedía la rutina.'
          : diff > 0 ? `Hiciste ${diff} ${diff === 1 ? 'rep' : 'reps'} de más${over ? ` en ${over} ${over === 1 ? 'serie' : 'series'}` : ''}: puede ser momento de subir el peso.`
          : `Te faltaron ${-diff} ${diff === -1 ? 'rep' : 'reps'}${missed ? ` en ${missed} ${missed === 1 ? 'serie' : 'series'}` : ''}.`}
      </Body>
    </Card>
  );
}

function SessionCard({ s, record, bodyweight, baseWord }: { s: ExerciseSession; record: boolean; bodyweight: boolean; baseWord: string }) {
  const { colors } = useTheme();
  const duration = formatDuration(s.durationMin);
  const diff = s.targetReps != null ? s.totalReps - s.targetReps : null;
  return (
    <Card style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Body weight="semibold">{shortDate(s.date)}</Body>
          {duration ? <Body size={13} color={colors.muted}>Entrenamiento de {duration}</Body> : null}
        </View>
        {record ? (
          <View style={{ backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Body size={12} weight="bold" color={colors.onAccent}>Récord</Body>
          </View>
        ) : null}
      </Row>

      {s.notes ? (
        <View style={{ backgroundColor: colors.bg, borderRadius: radius.md, padding: 10 }}>
          <Body size={13} color={colors.muted}>📝 {s.notes}</Body>
        </View>
      ) : null}
      <View style={{ gap: 6 }}>
        {s.sets.map((x) => {
          const d = repsDiff(x.reps, x.target);
          return (
            <Row key={x.n} style={{ gap: 10 }}>
              <Body size={13} weight="bold" color={colors.muted} style={{ width: 24 }}>S{x.n}</Body>
              <View style={{ flex: 1 }}>
                {x.parts ? (
                  <>
                    <Body weight="semibold">{x.parts.map((p) => formatSet(p.kg, p.reps)).join('  +  ')}</Body>
                    <Body size={12} color={colors.muted}>
                      Serie compuesta · {x.reps} reps{x.parts.some((p) => p.side != null) ? ` · ${x.parts.map((p) => fmtW(p.side ?? 0)).join(' + ')} por lado` : ''}
                    </Body>
                  </>
                ) : <Body weight="semibold">{formatSet(x.kg, x.reps)}</Body>}
                {!x.parts && x.side != null ? (
                  <Body size={12} color={colors.muted}>{fmtW(x.side)} por lado{x.base ? ` + ${fmtW(x.base)} de ${baseWord}` : ''}</Body>
                ) : null}
              </View>
              {x.rir != null ? <Body size={13} color={colors.muted}>RIR {x.rir >= 4 ? '4+' : x.rir}</Body> : null}
              {x.target != null ? <Body size={13} color={colors.muted}>obj. {x.target}</Body> : null}
              <DiffPill d={d} />
            </Row>
          );
        })}
      </View>

      <Row style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
        <Body size={13} color={colors.muted}>
          {bodyweight ? `${s.totalReps} reps en total` : `Vol. ${formatMetric('volume', s.volume)} · 1RM est. ${formatMetric('e1rm', s.e1rm)}`}
        </Body>
        {diff != null ? (
          <Body size={13} weight="bold" color={diff > 0 ? colors.data : diff < 0 ? colors.danger : colors.muted}>
            {diff === 0 ? 'Reps justas' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} reps`}
          </Body>
        ) : null}
      </Row>
    </Card>
  );
}
