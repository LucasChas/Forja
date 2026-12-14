import { View } from 'react-native';
import { Body, PressableScale } from './ui';
import { Icon } from './Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import { flush, usePending } from '@/lib/outbox';

/** Aviso cuando hay series guardadas en el teléfono que todavía no se subieron (sin conexión). Tocarlo reintenta. */
export function OfflineBadge() {
  const { colors } = useTheme();
  const pending = usePending();
  if (!pending) return null;
  return (
    <PressableScale onPress={() => { void flush(); }} accessibilityRole="button"
      accessibilityLabel={`${pending} cambios sin subir. Tocá para reintentar.`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.block, borderRadius: radius.lg, padding: 12 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} />
      <View style={{ flex: 1 }}>
        <Body size={14} weight="semibold">Sin conexión · {pending} {pending === 1 ? 'cambio guardado' : 'cambios guardados'} en el teléfono</Body>
        <Body size={12} color={colors.muted}>Seguí entrenando: se suben solos cuando vuelva la señal. Tocá para reintentar.</Body>
      </View>
      <Icon name="upload" color={colors.muted} />
    </PressableScale>
  );
}
