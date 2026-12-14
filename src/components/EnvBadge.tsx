import { View } from 'react-native';
import { Body } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';
import { isLocalSupabase, isProduction, supabaseHost } from '@/lib/env';

/** Cartel visible solo fuera de producción, para no confundir los usuarios de cada base. */
export function EnvBadge({ center = false }: { center?: boolean }) {
  const { colors } = useTheme();
  if (isProduction) return null;
  return (
    <View style={{ alignSelf: center ? 'center' : 'flex-start', backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
      <Body size={12} weight="bold" color="#FFFFFF">
        DESARROLLO · {isLocalSupabase ? 'Supabase local' : supabaseHost || 'sin Supabase'}
      </Body>
    </View>
  );
}
