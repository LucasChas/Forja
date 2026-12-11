import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Body, Label, PillTabs, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts, radius } from '@/lib/theme';
import { EQUIPMENT, EQUIPMENT_ORDER, type Equipment } from '@/lib/equipment';
import { formatKg, parseDecimal } from '@/lib/text';

/** Elige cómo se carga el ejercicio y, si va con discos, cuánto pesa la barra o el carro. */
export function EquipmentPicker({ equipment, base, onChange }: {
  equipment: Equipment; base: number; onChange: (equipment: Equipment, base: number | null) => void;
}) {
  const { colors } = useTheme();
  const info = EQUIPMENT[equipment];
  const options = info.baseOptions ?? [];
  const custom = !options.includes(base);
  const [other, setOther] = useState(custom ? formatKg(base) : '');
  const [showOther, setShowOther] = useState(custom);

  function pickType(eq: Equipment) {
    const next = EQUIPMENT[eq];
    onChange(eq, next.perSide ? next.defaultBase ?? 0 : null);
    setShowOther(false);
  }

  return (
    <View style={{ gap: 10 }}>
      <Label>Tipo de carga</Label>
      <PillTabs<Equipment> items={EQUIPMENT_ORDER.map((k) => ({ key: k, label: EQUIPMENT[k].label }))} value={equipment} onChange={pickType} />
      <Body size={13} color={colors.muted}>{info.help}</Body>

      {info.perSide ? (
        <View style={{ gap: 8 }}>
          <Label>{info.baseLabel}</Label>
          <PillTabs<string>
            items={[...options.map((o) => ({ key: String(o), label: `${formatKg(o)} kg` })), { key: 'other', label: 'Otro' }]}
            value={showOther ? 'other' : String(base)}
            onChange={(k) => {
              if (k === 'other') { setShowOther(true); return; }
              setShowOther(false);
              onChange(equipment, Number(k));
            }} />
          {showOther ? (
            <Row>
              <TextInput value={other} keyboardType="decimal-pad" placeholder="Kg" placeholderTextColor={colors.muted}
                accessibilityLabel={info.baseLabel}
                onChangeText={setOther}
                onEndEditing={() => { const v = parseDecimal(other); if (v != null) onChange(equipment, v); }}
                style={{
                  width: 110, height: 44, borderRadius: radius.sm, paddingHorizontal: 12, backgroundColor: colors.bg,
                  color: colors.ink, fontFamily: fonts.semibold, fontSize: 17,
                }} />
              <Body color={colors.muted}>kg</Body>
            </Row>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
