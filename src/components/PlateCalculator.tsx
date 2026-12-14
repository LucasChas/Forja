import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Body, Button, Display, Field, IconButton, Label, PressableScale, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import { formatKg, parseDecimal } from '@/lib/text';
import { ALL_PLATES, getAvailablePlates, platesForTotal, setAvailablePlates } from '@/lib/plates';

/** Hoja con la calculadora: total → kilos por lado y qué discos poner. */
export function PlateCalculator({ visible, base, baseWord, initialTotal, onClose, onUse }: {
  visible: boolean; base: number; baseWord: string; initialTotal: number | null;
  onClose: () => void; onUse?: (side: number) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [total, setTotal] = useState('');
  const [available, setAvailable] = useState(getAvailablePlates);
  const value = parseDecimal(total);
  const result = value != null ? platesForTotal(value, base, available) : null;

  function toggle(p: number) {
    const next = available.includes(p) ? available.filter((x) => x !== p) : [...available, p].sort((a, b) => b - a);
    if (next.length === 0) return;
    setAvailable(next);
    setAvailablePlates(next);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}
      onShow={() => setTotal(initialTotal != null ? formatKg(initialTotal) : '')}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Cerrar calculadora" />
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '85%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 20 + insets.bottom }} keyboardShouldPersistTaps="handled">
            <Row style={{ justifyContent: 'space-between' }}>
              <Display size={28}>Discos</Display>
              <IconButton icon="x" label="Cerrar" onPress={onClose} />
            </Row>
            <Field label="Peso total que querés (kg)" value={total} onChangeText={setTotal} keyboardType="decimal-pad"
              hint={`Incluye ${baseWord === 'carro' ? 'el carro' : 'la barra'} de ${formatKg(base)} kg.`} />

            {value != null && !result ? (
              <Body color={colors.danger}>Es menos que {baseWord === 'carro' ? 'el carro' : 'la barra'} sola ({formatKg(base)} kg).</Body>
            ) : null}
            {result ? (
              <View style={{ backgroundColor: colors.block, borderRadius: radius.lg, padding: 16, gap: 12 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Label>Por lado</Label>
                  <Display size={32}>{formatKg(result.side)} kg</Display>
                </Row>
                {result.plates.length ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }} accessible accessibilityLabel={`Discos por lado: ${result.plates.map(formatKg).join(', ')}`}>
                    <View style={{ width: 26, height: 10, borderRadius: 3, backgroundColor: colors.muted }} />
                    {result.plates.map((p, i) => (
                      <View key={i} style={{
                        height: 34 + (p / 25) * 70, minWidth: 34, paddingHorizontal: 6, borderRadius: 8,
                        backgroundColor: p >= 20 ? colors.accent : p >= 10 ? colors.ink : colors.blockStrong, alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Body size={13} weight="bold" color={p >= 10 ? '#FFFFFF' : colors.ink}>{formatKg(p)}</Body>
                      </View>
                    ))}
                  </View>
                ) : <Body color={colors.muted}>{baseWord === 'carro' ? 'El carro' : 'La barra'} sola, sin discos.</Body>}
                {result.remainder > 0 ? (
                  <Body size={13} color={colors.danger}>
                    No sale exacto con tus discos: faltan {formatKg(result.remainder)} kg por lado ({formatKg(value! - result.remainder * 2)} kg en total).
                  </Body>
                ) : null}
                {onUse ? <Button title={`Anotar ${formatKg(result.side)} por lado`} icon="check" size="md" variant="ink" onPress={() => { onUse(result.side); onClose(); }} /> : null}
              </View>
            ) : null}

            <View style={{ gap: 8 }}>
              <Label>Discos que hay en tu gimnasio</Label>
              <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                {ALL_PLATES.map((p) => {
                  const on = available.includes(p);
                  return (
                    <PressableScale key={p} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Disco de ${formatKg(p)} kilos`}
                      onPress={() => toggle(p)}
                      style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.block }}>
                      <Body size={14} weight="semibold" color={on ? colors.bg : colors.muted}>{formatKg(p)}</Body>
                    </PressableScale>
                  );
                })}
              </Row>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
