import { useState } from 'react';
import { router } from 'expo-router';
import { Switch } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { addBlock, createRoutine } from '@/lib/api';
import { Body, Button, Card, Display, Field, IconButton, Row, Screen } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';

export default function NewRoutine() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const month = new Date().toLocaleDateString('es', { month: 'long' });
  const [name, setName] = useState(month.charAt(0).toUpperCase() + month.slice(1));
  const [template, setTemplate] = useState(true);
  const [activate, setActivate] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    if (!name.trim()) return setError('Poné un nombre (por ejemplo, el mes).');
    setLoading(true);
    try {
      const r = await createRoutine({ name: name.trim(), activate });
      if (template) {
        await addBlock(r.id, 'warmup', 'Core', 0);
        for (let i = 1; i <= 3; i++) await addBlock(r.id, 'day', `Día ${i}`, i);
      }
      await qc.invalidateQueries();
      router.replace(`/routine/${r.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
  }

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={40}>Nueva rutina</Display>
      <Field label="Nombre del mes o mesociclo" value={name} onChangeText={setName} error={error} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body weight="semibold" style={{ flex: 1 }}>Empezar con Core + 3 días</Body>
          <Switch value={template} onValueChange={setTemplate} trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg} accessibilityLabel="Empezar con Core más 3 días" />
        </Row>
        <Body size={14} color={colors.muted}>Podés agregar, renombrar o borrar bloques después.</Body>
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body weight="semibold" style={{ flex: 1 }}>Usarla como rutina activa</Body>
          <Switch value={activate} onValueChange={setActivate} trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg} accessibilityLabel="Usarla como rutina activa" />
        </Row>
      </Card>
      <Button title="Crear rutina" onPress={create} loading={loading} />
    </Screen>
  );
}
