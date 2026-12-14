import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { studentOverview } from '@/lib/social';
import { formatMetric, formatDelta } from '@/lib/stats';
import { shortDate } from '@/lib/text';
import { useUnit } from '@/lib/units';
import { Body, Card, Display, Empty, ErrorBox, IconButton, Label, Loading, Row, Screen } from '@/components/ui';
import { Sparkline, WeeklyBars } from '@/components/ProgressChart';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

/** Progreso de un alumno, visto por su entrenador. */
export default function Student() {
  const { studentId, name } = useLocalSearchParams<{ studentId: string; name?: string }>();
  const { colors } = useTheme();
  useUnit();
  const q = useQuery({ queryKey: ['student', studentId], queryFn: () => studentOverview(studentId), retry: 0 });

  if (q.isLoading) return <Loading />;
  const d = q.data;
  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={40}>{d?.name ?? name ?? 'Alumno'}</Display>
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {d ? (
        <>
          <Body color={colors.muted}>
            {d.activeRoutine ? `Rutina activa: ${d.activeRoutine}. ` : 'Sin rutina activa. '}
            {d.lastSession ? `Último entrenamiento: ${shortDate(d.lastSession)}.` : 'Todavía no entrenó.'}
          </Body>
          <Card>
            <Label>Entrenamientos por semana</Label>
            <WeeklyBars values={d.weeks.map((w) => w.count)} met={d.weeks.map((w) => w.count >= 3)}
              labels={d.weeks.map((w, i) => (i === d.weeks.length - 1 ? 'Hoy' : `${w.start.getDate()}/${w.start.getMonth() + 1}`))}
              label={`Entrenamientos por semana: ${d.weeks.map((w) => w.count).join(', ')}`} />
          </Card>
          <Label style={{ paddingHorizontal: 4 }}>Ejercicios (últimas 12 semanas)</Label>
          {d.exercises.map((e) => {
            const last = e.values.at(-1) ?? 0;
            const delta = e.values.length > 1 ? last - e.values[0] : null;
            return (
              <Row key={e.exercise.id} style={{ backgroundColor: colors.block, borderRadius: radius.xl, padding: 16, gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Body weight="semibold">{e.exercise.name}</Body>
                  <Body size={13} color={colors.muted}>{e.sessions} {e.sessions === 1 ? 'sesión' : 'sesiones'}</Body>
                  {delta != null ? (
                    <Body size={13} weight="semibold" color={delta > 0 ? colors.data : delta < 0 ? colors.danger : colors.muted}>
                      {delta === 0 ? 'Sin cambios' : `${formatDelta(e.metric, delta)} en el período`}
                    </Body>
                  ) : null}
                </View>
                <Sparkline values={e.values.slice(-8)} />
                <Display size={20} color={colors.data}>{formatMetric(e.metric, last)}</Display>
              </Row>
            );
          })}
          {!d.exercises.length ? <Empty title="Sin series" text="Cuando registre entrenamientos, vas a ver su progreso acá." /> : null}
        </>
      ) : null}
    </Screen>
  );
}
