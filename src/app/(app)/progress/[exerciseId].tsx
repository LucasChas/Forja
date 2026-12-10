import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { exerciseProgress } from '@/lib/api';
import { Body, Card, Display, ErrorBox, IconButton, Label, Loading, Row, Screen } from '@/components/ui';
import { ProgressChart } from '@/components/ProgressChart';
import { useTheme } from '@/providers/ThemeProvider';
import { formatKg } from '@/lib/text';

export default function ExerciseProgress() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['progress', exerciseId], queryFn: () => exerciseProgress(exerciseId) });
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <Screen><ErrorBox error={q.error ?? 'Sin datos'} onRetry={q.refetch} /></Screen>;

  const { exercise, points } = q.data;
  const first = points[0]?.maxKg ?? 0, last = points.at(-1)?.maxKg ?? 0, best = Math.max(0, ...points.map((p) => p.maxKg));
  const diff = last - first;

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={36}>{exercise.name}</Display>
      <Row>
        {[
          { label: 'Último', value: `${formatKg(last)} kg`, color: colors.ink },
          { label: 'Máximo', value: `${formatKg(best)} kg`, color: colors.ink },
          { label: 'Cambio', value: `${diff >= 0 ? '+' : '−'}${formatKg(Math.abs(diff))} kg`, color: colors.data },
        ].map((s) => (
          <Card key={s.label} style={{ flex: 1, padding: 14, gap: 2 }}>
            <Label>{s.label}</Label>
            <Display size={24} color={s.color}>{s.value}</Display>
          </Card>
        ))}
      </Row>
      <Card>
        <Label>Peso máximo por sesión</Label>
        {points.length > 0 ? <ProgressChart points={points} /> : <Body color={colors.muted}>Todavía no hay series completadas.</Body>}
      </Card>
      <View style={{ gap: 6 }}>
        <Label>Historial</Label>
        {[...points].reverse().map((p, i) => (
          <Row key={i} style={{ justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Body>{new Date(p.date).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })}</Body>
            <Body weight="semibold">{formatKg(p.maxKg)} kg · vol. {Math.round(p.volume)}</Body>
          </Row>
        ))}
      </View>
    </Screen>
  );
}
