import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Body, Label, PressableScale, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts, radius } from '@/lib/theme';
import { EQUIPMENT, EQUIPMENT_ORDER, type Equipment } from '@/lib/equipment';
import { formatKg, parseDecimal } from '@/lib/text';

/**
 * Elige cómo se carga el ejercicio y, si va con discos, cuánto pesa la barra o el carro.
 * compact: versión para el entrenamiento (sin títulos, nombres cortos).
 */
export function EquipmentPicker({ equipment, base, onChange, compact }: {
  equipment: Equipment; base: number; onChange: (equipment: Equipment, base: number | null) => void; compact?: boolean;
}) {
  const { colors } = useTheme();
  const info = EQUIPMENT[equipment];
  const options = info.baseOptions ?? [];
  const custom = !options.includes(base);
  const [other, setOther] = useState(custom ? formatKg(base) : '');
  const [showOther, setShowOther] = useState(custom);

  function pickType(eq: Equipment) {
    if (eq === equipment) return;
    const next = EQUIPMENT[eq];
    onChange(eq, next.perSide ? next.defaultBase ?? 0 : null);
    setShowOther(false);
  }

  const baseWord = equipment === 'barbell' ? 'Barra' : 'Carro';

  return (
    <View style={{ gap: compact ? 8 : 10 }}>
      {compact ? null : <Label>Tipo de carga</Label>}
      <Chips<Equipment> items={EQUIPMENT_ORDER.map((k) => ({ key: k, label: compact ? EQUIPMENT[k].short : EQUIPMENT[k].label }))}
        value={equipment} onChange={pickType} />
      {compact && !info.perSide ? null : <Body size={13} color={colors.muted}>{info.help}</Body>}

      {info.perSide ? (
        <View style={{ gap: 6 }}>
          {compact ? null : <Label>{info.baseLabel}</Label>}
          <Row style={{ gap: 8 }}>
            {compact ? <Body size={13} weight="bold" style={{ minWidth: 44 }}>{baseWord}</Body> : null}
            <View style={{ flex: 1 }}>
              <Chips<string>
                items={[...options.map((o) => ({ key: String(o), label: `${formatKg(o)} kg` })), { key: 'other', label: 'Otro' }]}
                value={showOther ? 'other' : String(base)}
                onChange={(k) => {
                  if (k === 'other') { setShowOther(true); return; }
                  setShowOther(false);
                  onChange(equipment, Number(k));
                }} />
            </View>
          </Row>
          {showOther ? (
            <Row>
              <TextInput value={other} keyboardType="decimal-pad" placeholder="Kg" placeholderTextColor={colors.muted}
                accessibilityLabel={info.baseLabel}
                onChangeText={setOther}
                onEndEditing={() => { const v = parseDecimal(other); if (v != null) onChange(equipment, v); }}
                style={{
                  width: 110, height: 44, borderRadius: radius.sm, paddingHorizontal: 12, backgroundColor: compact ? colors.block : colors.bg,
                  color: colors.ink, fontFamily: fonts.semibold, fontSize: 17,
                }} />
              <Body color={colors.muted}>kg de {baseWord.toLowerCase()}</Body>
            </Row>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Opciones que se acomodan en varias líneas: todas quedan a la vista, sin desplazar. */
function Chips<T extends string>({ items, value, onChange }: { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityRole="radiogroup">
      {items.map((it) => {
        const on = it.key === value;
        return (
          <PressableScale key={it.key} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={it.label}
            onPress={() => onChange(it.key)}
            style={{ minHeight: 38, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? colors.ink : colors.block }}>
            <Body size={14} weight={on ? 'bold' : 'medium'} color={on ? colors.bg : colors.muted}>{it.label}</Body>
          </PressableScale>
        );
      })}
    </View>
  );
}
