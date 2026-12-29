import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { recentWeights, refreshHealth, useHealthStatus } from '@/lib/health';
import { saveBodyMetric, type BodyMetric } from '@/lib/body';
import { Body, Button, Card } from './ui';
import { useTheme } from '@/providers/ThemeProvider';

/** En Cuerpo: trae los pesos de Samsung Health (balanza, reloj) que FORJA todavía no tiene. */
export function HealthImport({ existing, onDone }: { existing: BodyMetric[]; onDone: () => void }) {
  const { colors } = useTheme();
  const status = useHealthStatus();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (status == null) void refreshHealth(); }, [status]);
  if (status !== 'on') return null;

  async function run() {
    setBusy(true);
    try {
      const have = new Set(existing.filter((m) => m.weight_kg != null).map((m) => m.measured_on));
      const fresh = (await recentWeights(90)).filter((w) => !have.has(w.date));
      for (const w of fresh) await saveBodyMetric(w.date, { weight_kg: w.kg });
      onDone();
      Alert.alert(fresh.length ? 'Listo' : 'Nada nuevo', fresh.length
        ? `Se trajeron ${fresh.length} ${fresh.length === 1 ? 'peso' : 'pesos'} de Samsung Health.`
        : 'No hay pesos en Samsung Health que falten en FORJA (últimos 90 días).');
    } catch (e) {
      Alert.alert('No se pudo traer', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: 8 }}>
      <Body weight="semibold">Samsung Health conectado</Body>
      <Body size={13} color={colors.muted}>El peso que cargás acá se manda solo. También podés traer el que registró tu balanza o tu reloj.</Body>
      <Button title="Traer pesos de Samsung Health" variant="soft" size="md" loading={busy} onPress={run} />
    </Card>
  );
}
