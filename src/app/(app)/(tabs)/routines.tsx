import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { listRoutines } from '@/lib/api';
import { Body, Button, Display, Empty, ErrorBox, Loading, PressableScale, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

export default function Routines() {
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['routines'], queryFn: listRoutines });
  if (q.isLoading) return <Loading />;

  return (
    <Screen inTabs>
      <Display size={40}>Rutinas</Display>
      <Row>
        <Button title="Importar" icon="upload" style={{ flex: 1 }} onPress={() => router.push('/import')} />
        <Button title="Nueva" icon="plus" variant="soft" style={{ flex: 1 }} onPress={() => router.push('/routine/new')} />
      </Row>
      <Row>
        <Button title="Armar con IA" icon="sparkle" variant="soft" size="md" style={{ flex: 1 }} onPress={() => router.push('/import/generate')} />
        <Button title="Biblioteca" icon="list" variant="soft" size="md" style={{ flex: 1 }} onPress={() => router.push('/library')} />
      </Row>
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {q.data?.length === 0 ? <Empty title="Todavía nada" text="Importá el plan del mes o creá una rutina desde cero." /> : null}
      {q.data?.map((r) => (
        <PressableScale key={r.id} accessibilityRole="button" accessibilityLabel={`Abrir ${r.name}`} onPress={() => router.push(`/routine/${r.id}`)}
          style={{ backgroundColor: colors.block, borderRadius: radius.xl, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Display size={22}>{r.name}</Display>
            <Body size={14} color={colors.muted}>
              {r.source === 'import' ? 'Importada' : 'Manual'} · {new Date(r.created_at).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Body>
          </View>
          {r.is_active ? (
            <View style={{ backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Body size={12} weight="bold" color={colors.bg}>ACTIVA</Body>
            </View>
          ) : null}
          <Icon name="chevronRight" color={colors.muted} />
        </PressableScale>
      ))}
    </Screen>
  );
}
