import { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { flush, onFlushed, pendingCount } from '@/lib/outbox';
import { useTheme } from '@/providers/ThemeProvider';
import { getProfile } from '@/lib/api';
import { setUnit } from '@/lib/units';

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
