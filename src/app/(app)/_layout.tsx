import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { Body, Button, Display } from '@/components/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { flush, onFlushed, pendingCount } from '@/lib/outbox';
import { useTheme } from '@/providers/ThemeProvider';
import { getProfile } from '@/lib/api';
import { setUnit } from '@/lib/units';

/** Si una pantalla falla al dibujarse, se muestra esto en vez de cerrar la app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  const qc = useQueryClient();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: 'center', gap: 16 }}>
      <Display size={32}>Algo falló</Display>
      <Body color={colors.muted}>Esta pantalla tuvo un error. Tus datos están a salvo. Probá de nuevo; si sigue pasando, mandanos este mensaje:</Body>
      <Body size={13} color={colors.muted}>{error.message}</Body>
      <Button title="Reintentar" onPress={() => { qc.clear(); void retry(); }} />
    </View>
  );
}

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const { colors } = useTheme();
  // La unidad de peso viaja con la cuenta: al entrar en otro teléfono se usa la misma.
  const profile = useQuery({ queryKey: ['profile'], queryFn: getProfile });
  const unit = profile.data?.weight_unit;
  useEffect(() => { if (unit) setUnit(unit); }, [unit]);

  // Lo anotado sin conexión se sube al abrir la app, al volver a ella y cada 20 s mientras quede algo.
  const qc = useQueryClient();
  useEffect(() => {
    void flush();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void flush(); });
    const timer = setInterval(() => { if (pendingCount()) void flush(); }, 20_000);
    const off = onFlushed(() => { void qc.invalidateQueries(); });
    return () => { sub.remove(); clearInterval(timer); off(); };
  }, [qc]);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="video/[exerciseId]" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
