import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { progressOverview, type ExerciseOverview, type ProgressOverview } from '@/lib/api';
import { formatDelta, formatMetric } from '@/lib/stats';
import { toUnit, useUnit } from '@/lib/units';
import { formatInt, shortDate } from '@/lib/text';
import { Body, Button, Card, Display, Empty, ErrorBox, Label, Loading, PillTabs, PressableScale, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Sparkline, WeeklyBars } from '@/components/ProgressChart';
import { Heatmap } from '@/components/Heatmap';
import { MuscleBars, MuscleMap } from '@/components/MuscleMap';
import { WeeklyShare } from '@/components/WeeklyShare';
import { AiInsights } from '@/components/AiInsights';
import { exportHistory } from '@/lib/body';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, space } from '@/lib/theme';

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export default function Progress() {
  useUnit(); // si cambiás kg/lb en el perfil, se vuelve a dibujar
  const q = useQuery({ queryKey: ['progress'], queryFn: progressOverview });
  const refetch = q.refetch;
  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  const { colors } = useTheme();
  const [exporting, setExporting] = useState(false);
  if (q.isLoading) return <Loading />;
  const data = q.data;
  const empty = !data || data.groups.length === 0;

  return (
    <Screen inTabs>
      <Display size={40}>Progreso</Display>
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {data ? <Summary data={data} /> : null}
      {empty && !q.error ? (
        <Empty title="Sin series todavía" text="Cuando completes series en un entrenamiento, acá vas a ver cómo evoluciona cada ejercicio." />
      ) : null}
      <PressableScale onPress={() => router.push('/body')} accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.xl, backgroundColor: colors.block }}>
        <Icon name="user" color={colors.ink} />
        <View style={{ flex: 1 }}>
          <Body weight="semibold">Cuerpo</Body>
          <Body size={13} color={colors.muted}>Peso, medidas y fotos de progreso</Body>
        </View>
        <Icon name="chevronRight" color={colors.muted} size={18} />
      </PressableScale>
      {data && !empty ? (
        <>
          <Card style={{ gap: 12 }}>
            <Label>Músculos esta semana</Label>
            <MuscleMap data={data.muscles} />
            <MuscleBars data={data.muscles} />
          </Card>
          <Card style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label>Días entrenados</Label>
              <Body size={13} color={colors.muted}>Últimas 17 semanas</Body>
            </Row>
            <Heatmap days={data.days} />
          </Card>
          <AiInsights />
          <WeeklyShare data={data} />
        </>
      ) : null}
      {data && data.records.length > 0 ? <Records data={data} /> : null}
      {data?.groups.map((g) => (
        <View key={g.title} style={{ gap: space.sm }}>
          <Label style={{ paddingHorizontal: 4 }}>{g.title}</Label>
          {g.items.map((item) => <ExerciseRow key={item.exercise.id} item={item} />)}
        </View>
      ))}
      {data && !empty ? (
        <Button title="Exportar historial (CSV / Excel)" icon="file" variant="soft" size="md" loading={exporting}
          onPress={async () => {
            setExporting(true);
            try { await exportHistory(); } catch (e) { Alert.alert('No se pudo exportar', e instanceof Error ? e.message : String(e)); } finally { setExporting(false); }
          }} />
      ) : null}
    </Screen>
  );
}

function Summary({ data }: { data: ProgressOverview }) {
  const { colors } = useTheme();
  const unit = useUnit();
  const [view, setView] = useState<'count' | 'volume'>('count');
  const thisWeek = data.weeks.at(-1)!;
  const met = data.weeks.map((w) => w.count >= data.weeklyTarget);
  const values = data.weeks.map((w) => (view === 'count' ? w.count : w.volume));
  const labels = data.weeks.map((w, i) => (i === data.weeks.length - 1 ? 'Hoy' : `${w.start.getDate()}/${w.start.getMonth() + 1}`));
  const todayIdx = (new Date().getDay() + 6) % 7;
  const metWeeks = met.slice(0, -1).filter(Boolean).length;

  return (
    <>
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1.25, gap: 8 }}>
          <Label>Esta semana</Label>
          <Row style={{ alignItems: 'baseline', gap: 4 }}>
            <Display size={36} color={thisWeek.count >= data.weeklyTarget ? colors.data : colors.ink}>{thisWeek.count}</Display>
            <Display size={20} color={colors.muted}>/ {data.weeklyTarget}</Display>
          </Row>
          <View style={{ flexDirection: 'row', gap: 4 }} accessible
            accessibilityLabel={`Entrenaste ${thisWeek.count} de ${data.weeklyTarget} veces esta semana`}>
            {DAYS.map((d, i) => (
              <View key={i} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
                <View style={{
                  width: '100%', aspectRatio: 1, maxWidth: 22, borderRadius: 11,
                  backgroundColor: thisWeek.days[i] ? colors.data : colors.bg,
                  borderWidth: i === todayIdx ? 2 : 0, borderColor: colors.ink,
                }} />
                <Body size={10} weight="semibold" color={i === todayIdx ? colors.ink : colors.muted}>{d}</Body>
              </View>
            ))}
          </View>
        </Card>
        <Card style={{ flex: 1, gap: 4 }}>
          <Label>Racha</Label>
          <Display size={36} color={data.streak > 0 ? colors.accent : colors.ink}>{data.streak}</Display>
          <Body size={13} color={colors.muted}>
            {data.streak === 1 ? 'semana cumpliendo' : 'semanas cumpliendo'} el objetivo de {data.weeklyTarget}
          </Body>
        </Card>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>Últimas 8 semanas</Label>
          <Body size={13} color={colors.muted}>{metWeeks} de 7 cumplidas</Body>
        </Row>
        <PillTabs<'count' | 'volume'> items={[{ key: 'count', label: 'Entrenamientos' }, { key: 'volume', label: 'Volumen' }]}
          value={view} onChange={setView} />
        <WeeklyBars values={values} met={met} labels={labels}
          label={view === 'count'
            ? `Entrenamientos por semana: ${values.join(', ')}`
            : `Volumen por semana en ${unit === 'lb' ? 'libras' : 'kilos'}: ${values.map((v) => formatInt(toUnit(v)!)).join(', ')}`} />
        <Body size={13} color={colors.muted}>
          {view === 'count'
            ? `En azul, las semanas en que llegaste a ${data.weeklyTarget} entrenamientos. Total: ${data.totalSessions}.`
            : `Peso × repeticiones de todas las series. Esta semana: ${formatInt(toUnit(thisWeek.volume)!)} ${unit}.`}
        </Body>
      </Card>
    </>
  );
}

function Records({ data }: { data: ProgressOverview }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Label style={{ paddingHorizontal: 4 }}>Récords del último mes</Label>
      <View style={{ backgroundColor: colors.block, borderRadius: radius.xl, overflow: 'hidden' }}>
        {data.records.map((r, i) => (
          <PressableScale key={`${r.exerciseId}${r.date}`} accessibilityRole="button"
            accessibilityLabel={`Récord en ${r.name}: ${formatMetric(r.metric, r.value)}`}
            onPress={() => router.push(`/progress/${r.exerciseId}`)}
            style={{
              flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12,
              borderTopWidth: i ? 1 : 0, borderTopColor: colors.border,
            }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="sparkle" size={18} color={colors.onAccent} />
            </View>
            <View style={{ flex: 1 }}>
              <Body weight="semibold" numberOfLines={1}>{r.name}</Body>
              <Body size={13} color={colors.muted}>{shortDate(r.date)}</Body>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Body weight="bold">{formatMetric(r.metric, r.value)}</Body>
              <Body size={13} weight="semibold" color={colors.data}>{formatDelta(r.metric, r.value - r.previous)}</Body>
            </View>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

function ExerciseRow({ item }: { item: ExerciseOverview }) {
  const { colors } = useTheme();
  const bodyweight = item.metric === 'maxReps';
  const delta = item.delta;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`Progreso de ${item.exercise.name}`}
      onPress={() => router.push(`/progress/${item.exercise.id}`)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.xl, backgroundColor: colors.block }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Display size={18} numberOfLines={2}>{item.exercise.name}</Display>
        <Body size={13} color={colors.muted}>{item.sessions} {item.sessions === 1 ? 'sesión' : 'sesiones'}</Body>
        {delta != null ? (
          <Body size={13} weight="semibold" color={delta > 0 ? colors.data : delta < 0 ? colors.danger : colors.muted}>
            {delta === 0 ? 'Igual que la anterior' : `${formatDelta(item.metric, delta)} vs. anterior`}
          </Body>
        ) : null}
      </View>
      <Sparkline values={item.spark} />
      <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
        <Display size={22} color={colors.data}>{formatMetric(item.metric, item.last)}</Display>
        <Body size={12} color={colors.muted}>{bodyweight ? 'reps máx.' : 'última'}</Body>
      </View>
      <Icon name="chevronRight" color={colors.muted} size={18} />
    </PressableScale>
  );
}
