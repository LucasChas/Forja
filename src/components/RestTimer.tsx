import { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Body, Display, IconButton, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

/** Cuenta regresiva de descanso; avisa con vibración al terminar. */
export function RestTimer({ endsAt, onChange }: { endsAt: number | null; onChange: (endsAt: number | null) => void }) {
  const { colors } = useTheme();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);

  const left = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (endsAt && left === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onChange(null);
    }
  }, [left, endsAt, onChange]);

  if (!endsAt) return null;
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.ink, borderRadius: radius.xl, padding: 14, paddingLeft: 20 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Body size={12} weight="semibold" color={colors.bg} style={{ letterSpacing: 1.2 }}>DESCANSO</Body>
          <Display size={36} color={colors.bg}>{mm}:{ss}</Display>
        </View>
        <Row>
          <IconButton icon="x" label="Saltar descanso" onPress={() => onChange(null)} />
          <IconButton icon="plus" label="Sumar 15 segundos" onPress={() => onChange(endsAt + 15_000)} />
        </Row>
      </Row>
    </View>
  );
}
