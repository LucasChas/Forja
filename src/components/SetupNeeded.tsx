import { Body, Card, Display, Screen } from './ui';
import { useTheme } from '@/providers/ThemeProvider';

/** Se muestra si falta el archivo .env con los datos de Supabase. */
export default function SetupNeeded() {
  const { colors } = useTheme();
  return (
    <Screen>
      <Display size={36}>Falta configurar Supabase</Display>
      <Card>
        <Body>Creá un archivo <Body weight="bold">.env</Body> en la raíz del proyecto copiando <Body weight="bold">.env.example</Body> y completá:</Body>
        <Body weight="semibold">EXPO_PUBLIC_SUPABASE_URL</Body>
        <Body weight="semibold">EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY</Body>
        <Body color={colors.muted} size={14}>Después reiniciá con: npx expo start --clear</Body>
      </Card>
    </Screen>
  );
}
