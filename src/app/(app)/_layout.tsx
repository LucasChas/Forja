import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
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
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="video/[exerciseId]" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
