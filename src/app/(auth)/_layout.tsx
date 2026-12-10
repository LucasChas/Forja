import { Stack } from 'expo-router';
import { useTheme } from '@/providers/ThemeProvider';

export const unstable_settings = { anchor: 'sign-in' };

export default function AuthLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
