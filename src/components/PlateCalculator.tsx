import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Body, Button, Display, Field, IconButton, Label, PressableScale, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import { parseDecimal } from '@/lib/text';
import { getAvailablePlates, platesForTotal, setAvailablePlates } from '@/lib/plates';
import { PLATES, fmtN, fromUnit, toUnit, useUnit } from '@/lib/units';

/** Hoja con la calculadora: total → peso por lado y qué discos poner. base, initialTotal y onUse van en kg; adentro se trabaja en la unidad elegida. */
export function PlateCalculator({ visible, base, baseWord, initialTotal, onClose, onUse }: {
  visible: boolean; base: number; baseWord: string; initialTotal: number | null;
  onClose: () => void; onUse?: (side: number) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const unit = useUnit();
  const baseU = toUnit(base) ?? 0;
  const [total, setTotal] = useState('');
  const [available, setAvailable] = useState(() => getAvailablePlates(unit));
  const value = parseDecimal(total);
  const result = value != null ? platesForTotal(value, baseU, available) : null;
  const big = unit === 'lb' ? 25 : 10; // discos grandes en color oscuro
  const max = PLATES[unit][0];

  function toggle(p: number) {
    const next = available.includes(p) ? available.filter((x) => x !== p) : [...available, p].sort((a, b) => b - a);
    if (next.length === 0) return;
    setAvailable(next);
    setAvailablePlates(next, unit);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}
      onShow={() => setTotal(initialTotal != null ? fmtN(toUnit(initialTotal)) : '')}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Cerrar calculadora" />
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '85%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 20 + insets.bottom }} keyboardShouldPersistTaps="handled">
            <Row style={{ justifyContent: 'space-between' }}>
              <Display size={28}>Discos</Display>
              <IconButton icon="x" label="Cerrar" onPress={onClose} />
            </Row>
            <Field label={`Peso total que querés (${unit})`} value={total} onChangeText={setTotal} keyboardType="decimal-pad"
              hint={`Incluye ${baseWord === 'carro' ? 'el carro' : 'la barra'} de ${fmtN(baseU)} ${unit}.`} />

            {value != null && !result ? (
              <Body color={colors.danger}>Es menos que {baseWord === 'carro' ? 'el carro' : 'la barra'} sola ({fmtN(baseU)} {unit}).</Body>
            ) : null}
            {result ? (
              <View style={{ backgroundColor: colors.block, borderRadius: radius.lg, padding: 16, gap: 12 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Label>Por lado</Label>
                  <Display size={32}>{fmtN(result.side)} {unit}</Display>
                </Row>
                {result.plates.length ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }} accessible accessibilityLabel={`Discos por lado: ${result.plates.map(fmtN).join(', ')}`}>
                    <View style={{ width: 26, height: 10, borderRadius: 3, backgroundColor: colors.muted }} />
                    {result.plates.map((p, i) => (
                      <View key={i} style={{
                        height: 34 + (p / max) * 70, minWidth: 34, paddingHorizontal: 6, borderRadius: 8,
                        backgroundColor: p >= max * 0.75 ? colors.accent : p >= big ? colors.ink : colors.blockStrong, alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Body size={13} weight="bold" color={p >= big ? '#FFFFFF' : colors.ink}>{fmtN(p)}</Body>
                      </View>
                    ))}
                  </View>
                ) : <Body color={colors.muted}>{baseWord === 'carro' ? 'El carro' : 'La barra'} sola, sin discos.</Body>}
                {result.remainder > 0 ? (
                  <Body size={13} color={colors.danger}>
                    No sale exacto con tus discos: faltan {fmtN(result.remainder)} {unit} por lado ({fmtN(value! - result.remainder * 2)} {unit} en total).
                  </Body>
                ) : null}
                {onUse ? <Button title={`Anotar ${fmtN(result.side)} por lado`} icon="check" size="md" variant="ink" onPress={() => { onUse(fromUnit(result.side) ?? 0); onClose(); }} /> : null}
              </View>
            ) : null}

            <View style={{ gap: 8 }}>
              <Label>Discos que hay en tu gimnasio</Label>
              <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                {PLATES[unit].map((p) => {
                  const on = available.includes(p);
                  return (
                    <PressableScale key={p} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Disco de ${fmtN(p)} ${unit === 'lb' ? 'libras' : 'kilos'}`}
                      onPress={() => toggle(p)}
                      style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.block }}>
                      <Body size={14} weight="semibold" color={on ? colors.bg : colors.muted}>{fmtN(p)}</Body>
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
