import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { exercisesWithHistory } from '@/lib/api';
import { Body, Display, Empty, ErrorBox, Loading, PressableScale, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import { formatKg } from '@/lib/text';

export default function Progress() {
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['progress'], queryFn: exercisesWithHistory });
  if (q.isLoading) return <Loading />;
  return (
    <Screen inTabs>
      <Display size={40}>Progreso</Display>
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {q.data?.length === 0 ? <Empty title="Sin datos aún" text="Cuando completes series con peso, acá vas a ver cómo evoluciona cada ejercicio." /> : null}
      {q.data?.map((e) => (
        <PressableScale key={e.id} accessibilityRole="button" accessibilityLabel={`Progreso de ${e.name}`} onPress={() => router.push(`/progress/${e.id}`)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.xl, backgroundColor: colors.block }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Display size={19}>{e.name}</Display>
            <Body size={14} color={colors.muted}>{e.sessions} {e.sessions === 1 ? 'sesión' : 'sesiones'}</Body>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Display size={24} color={colors.data}>{formatKg(e.best)} kg</Display>
            <Body size={12} color={colors.muted}>máximo</Body>
          </View>
          <Icon name="chevronRight" color={colors.muted} />
        </PressableScale>
      ))}
    </Screen>
  );
}
