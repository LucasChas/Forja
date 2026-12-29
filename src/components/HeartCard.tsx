import { useEffect } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { heartRateBetween, refreshHealth, useHealthStatus } from '@/lib/health';
import { Body, Card, Display, Label, PressableScale, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';

/** Pulso que midió el reloj durante el entrenamiento (vía Health Connect). */
export function HeartCard({ start, end }: { start: string; end: string | null }) {
  const { colors } = useTheme();
  const status = useHealthStatus();
  useEffect(() => { if (status == null) void refreshHealth(); }, [status]);
  const q = useQuery({
    queryKey: ['heart', start, end],
    queryFn: () => heartRateBetween(start, end!),
    enabled: status === 'on' && !!end,
    staleTime: Infinity,
  });

  if (status === 'off') {
    return (
      <PressableScale accessibilityRole="button" onPress={() => router.push('/watch')}>
        <Card style={{ gap: 4 }}>
          <Body weight="semibold">¿Ver el pulso del reloj?</Body>
          <Body size={13} color={colors.muted}>Conectá Samsung Health en Perfil → Reloj y acá vas a ver tu pulso promedio, el máximo y las calorías de cada entrenamiento.</Body>
        </Card>
      </PressableScale>
    );
  }
  if (status !== 'on' || !end || !q.data) return null;
  const h = q.data;
  const stat = (value: string, label: string) => (
    <View style={{ flex: 1, gap: 2 }}>
      <Display size={24} color={colors.accent}>{value}</Display>
      <Body size={12} weight="semibold" color={colors.muted}>{label}</Body>
    </View>
  );
  return (
    <Card style={{ gap: 10 }}>
      <Label>Pulso (del reloj)</Label>
      <Row style={{ gap: 12 }}>
        {stat(String(h.avg), 'ppm promedio')}
        {stat(String(h.max), 'ppm máximo')}
        {h.calories != null ? stat(String(h.calories), 'kcal activas') : null}
      </Row>
    </Card>
  );
}
