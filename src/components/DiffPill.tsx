import { View } from 'react-native';
import { Body } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

/** "+2" en azul, "−1" en rojo, "✓" si coincide con el objetivo. */
export function DiffPill({ d, bg }: { d: number | null; bg?: string }) {
  const { colors } = useTheme();
  if (d == null) return <View style={{ width: 40 }} />;
  const color = d > 0 ? colors.data : d < 0 ? colors.danger : colors.muted;
  return (
    <View style={{ minWidth: 40, alignItems: 'center', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: bg ?? colors.bg }}
      accessible accessibilityLabel={d === 0 ? 'Igual al objetivo' : d > 0 ? `${d} de más` : `${-d} de menos`}>
      <Body size={12} weight="bold" color={color}>{d === 0 ? '=' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`}</Body>
    </View>
  );
}
