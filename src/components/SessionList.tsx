import { View } from 'react-native';
import { router } from 'expo-router';
import type { SessionListItem } from '@/lib/history';
import { formatDuration } from '@/lib/text';
import { Body, PressableScale } from './ui';
import { Icon } from './Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

/** Lista de entrenamientos tocables (se usa en Historial y en Hoy). */
export function SessionList({ items }: { items: SessionListItem[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.block, borderRadius: radius.xl, overflow: 'hidden' }}>
      {items.map((s, i) => {
        const minutes = s.finished_at ? Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000) : null;
        const date = new Date(s.started_at).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
        return (
          <PressableScale key={s.id} accessibilityRole="button" accessibilityLabel={`${s.block?.name ?? 'Entrenamiento'} del ${date}. Ver detalle`}
            onPress={() => router.push(`/session/${s.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Body weight="semibold">{s.block?.name ?? 'Entrenamiento'}</Body>
              <Body size={13} color={s.finished_at ? colors.muted : colors.accent}>
                {s.finished_at ? `${date} · ${formatDuration(minutes) ?? 'Terminado'}` : `${date} · Sin terminar`}
              </Body>
              {s.notes ? <Body size={13} color={colors.muted} numberOfLines={1}>📝 {s.notes}</Body> : null}
            </View>
            <Icon name="chevronRight" color={colors.muted} size={18} />
          </PressableScale>
        );
      })}
    </View>
  );
}
