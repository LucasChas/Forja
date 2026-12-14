import { useEffect, useState } from 'react';
import { Vibration, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Body, Display, IconButton, PressableScale, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import { REST_OPTIONS, formatRest } from '@/lib/rest';

/** Cuenta regresiva de descanso, fija abajo de la pantalla; vibra al terminar. */
export function RestTimer({ endsAt, onChange }: { endsAt: number | null; onChange: (endsAt: number | null) => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 250);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [endsAt]);

  const left = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (endsAt && left === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Vibration.vibrate([0, 400, 200, 400]);
      onChange(null);
    }
  }, [left, endsAt, onChange]);

  if (!endsAt) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(insets.bottom, 12) }}>
      <View accessibilityLiveRegion="polite"
        style={{ backgroundColor: colors.ink, borderRadius: radius.xl, padding: 12, paddingLeft: 20, elevation: 8, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Body size={12} weight="semibold" color={colors.bg} style={{ letterSpacing: 1.2 }}>DESCANSO</Body>
            <Display size={36} color={colors.bg}>{formatRest(left)}</Display>
          </View>
          <Row style={{ gap: 6 }}>
            <IconButton icon="minus" label="Restar 15 segundos" onPress={() => onChange(Math.max(Date.now() + 1000, endsAt - 15_000))} />
            <IconButton icon="plus" label="Sumar 15 segundos" onPress={() => onChange(endsAt + 15_000)} />
            <IconButton icon="x" label="Saltar descanso" onPress={() => onChange(null)} />
          </Row>
        </Row>
      </View>
    </View>
  );
}

/** Chips para elegir cuánto dura el descanso. */
export function RestPicker({ value, onChange }: { value: number; onChange: (s: number) => void }) {
  const { colors } = useTheme();
  return (
    <Row style={{ gap: 6, flexWrap: 'wrap' }}>
      <Body size={13} weight="semibold" color={colors.muted}>Descanso</Body>
      {REST_OPTIONS.map((s) => {
        const on = s === value;
        return (
          <PressableScale key={s} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`Descanso de ${formatRest(s)}`}
            onPress={() => onChange(s)}
            style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.block }}>
            <Body size={13} weight="semibold" color={on ? colors.bg : colors.ink}>{formatRest(s)}</Body>
          </PressableScale>
        );
      })}
    </Row>
  );
}
