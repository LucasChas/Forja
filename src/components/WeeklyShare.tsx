import { useRef, useState, type ComponentRef } from 'react';
import { Alert, Platform, Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Body, Button, Display, Label, Row } from './ui';
import { LogoMark } from './Icon';
import { palettes, radius } from '@/lib/theme';
import { muscleLabel } from '@/lib/muscles';
import { formatInt } from '@/lib/text';
import { toUnit, useUnit } from '@/lib/units';
import type { ProgressOverview } from '@/lib/api';

const lastWeek = (iso: string) => Date.now() - Date.parse(iso) < 7 * 86400_000;

/** Tarjeta con el resumen de la semana, para compartir como imagen (historias, WhatsApp). */
export function WeeklyShare({ data }: { data: ProgressOverview }) {
  const unit = useUnit();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const c = palettes.dark; // la tarjeta siempre en oscuro: se ve bien en cualquier red
  const week = data.weeks.at(-1)!;
  const top = data.muscles.filter((m) => m.week > 0 && m.muscle !== 'other').slice(0, 3);
  const sets = data.muscles.reduce((a, m) => a + m.week, 0);
  const prs = data.records.filter((r) => lastWeek(r.date));
  const text = `Mi semana en FORJA: ${week.count} entrenamientos, ${sets} series, ${formatInt(toUnit(week.volume)!)} ${unit} levantados`
    + `${prs.length ? `, ${prs.length} ${prs.length === 1 ? 'récord' : 'récords'}` : ''}. Racha: ${data.streak} ${data.streak === 1 ? 'semana' : 'semanas'}.`;

  async function share() {
    setBusy(true);
    try {
      if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
        await Share.share({ message: text });
        return;
      }
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Compartir mi semana' });
    } catch (e) {
      Alert.alert('No se pudo compartir', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const stat = (value: string, label: string) => (
    <View style={{ flex: 1, gap: 2 }}>
      <Display size={30} color={c.ink}>{value}</Display>
      <Body size={12} weight="semibold" color={c.muted}>{label}</Body>
    </View>
  );

  return (
    <View style={{ gap: 10 }}>
      <View ref={ref} collapsable={false} style={{ backgroundColor: c.bg, borderRadius: radius.xl, padding: 20, gap: 16 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label color={c.muted}>Mi semana</Label>
          <LogoMark size={28} bg={c.accent} fg="#FFFFFF" />
        </Row>
        <Row style={{ gap: 12 }}>
          {stat(String(week.count), week.count === 1 ? 'entrenamiento' : 'entrenamientos')}
          {stat(String(sets), 'series')}
          {stat(formatInt(toUnit(week.volume)!), `${unit} levantados`)}
        </Row>
        {top.length ? (
          <Body size={14} color={c.ink}>Más trabajado: {top.map((m) => muscleLabel(m.muscle)).join(' · ')}</Body>
        ) : null}
        {prs.length ? (
          <Body size={14} weight="semibold" color={c.accent}>🏆 {prs.map((r) => r.name).slice(0, 3).join(', ')}</Body>
        ) : null}
        <Body size={12} color={c.muted}>Racha: {data.streak} {data.streak === 1 ? 'semana' : 'semanas'} cumpliendo · FORJA</Body>
      </View>
      <Button title="Compartir mi semana" icon="upload" variant="soft" size="md" loading={busy} onPress={share} />
    </View>
  );
}
