import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Body, Label, PressableScale, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts, radius } from '@/lib/theme';
import { EQUIPMENT, EQUIPMENT_ORDER, type Equipment } from '@/lib/equipment';
import { parseDecimal } from '@/lib/text';
import { BASE_OPTIONS, fmtN, fromUnit, toUnit, useUnit } from '@/lib/units';

/**
 * Elige cómo se carga el ejercicio y, si va con discos, cuánto pesa la barra o el carro.
 * compact: versión para el entrenamiento (sin títulos, nombres cortos).
 */
export function EquipmentPicker({ equipment, base, onChange, compact }: {
  equipment: Equipment; base: number; onChange: (equipment: Equipment, base: number | null) => void; compact?: boolean;
}) {
  const { colors } = useTheme();
  const unit = useUnit();
  const info = EQUIPMENT[equipment];
  // Las opciones se muestran en la unidad elegida (barra de 20 kg o de 45 lb); base siempre llega en kg.
  const options = info.perSide ? BASE_OPTIONS[unit][equipment as 'barbell' | 'plate_loaded'] : [];
  const shown = toUnit(base) ?? 0;
  const selected = options.find((o) => Math.abs(o - shown) < 0.15);
  const custom = selected === undefined;
  const [other, setOther] = useState(custom ? fmtN(shown) : '');
  const [showOther, setShowOther] = useState(custom);

  function pickType(eq: Equipment) {
    if (eq === equipment) return;
    const next = EQUIPMENT[eq];
    // Barra por defecto: 20 kg o 45 lb según la unidad.
    const def = next.perSide ? BASE_OPTIONS[unit][eq as 'barbell' | 'plate_loaded'][0] : null;
    onChange(eq, next.perSide ? (eq === 'barbell' ? fromUnit(def) : 0) : null);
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
                items={[...options.map((o) => ({ key: String(o), label: `${fmtN(o)} ${unit}` })), { key: 'other', label: 'Otro' }]}
                value={showOther ? 'other' : String(selected)}
                onChange={(k) => {
                  if (k === 'other') { setShowOther(true); return; }
                  setShowOther(false);
                  onChange(equipment, fromUnit(Number(k)));
                }} />
            </View>
          </Row>
          {showOther ? (
            <Row>
              <TextInput value={other} keyboardType="decimal-pad" placeholder={unit === 'lb' ? 'Lb' : 'Kg'} placeholderTextColor={colors.muted}
                accessibilityLabel={info.baseLabel}
                onChangeText={setOther}
                onEndEditing={() => { const v = parseDecimal(other); if (v != null) onChange(equipment, fromUnit(v)); }}
                style={{
                  width: 110, height: 44, borderRadius: radius.sm, paddingHorizontal: 12, backgroundColor: compact ? colors.block : colors.bg,
                  color: colors.ink, fontFamily: fonts.semibold, fontSize: 17,
                }} />
              <Body color={colors.muted}>{unit} de {baseWord.toLowerCase()}</Body>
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
