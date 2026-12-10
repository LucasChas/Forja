import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { saveDraftRoutine } from '@/lib/api';
import { clearDraft, getDraft, newKey } from '@/lib/draftStore';
import { parseScheme, formatReps } from '@/lib/reps';
import { Body, Button, Card, Display, Empty, Field, IconButton, Label, PillTabs, Row, Screen } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';
import type { BlockKind, DraftBlock, DraftExercise, DraftRoutine } from '@/lib/types';

const LOW_CONFIDENCE = 0.7;

export default function Review() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const initial = getDraft();
  const [draft, setDraft] = useState<DraftRoutine | null>(initial?.draft ?? null);
  const [activate, setActivate] = useState(true);
  const [saving, setSaving] = useState(false);

  if (!draft) {
    return (
      <Screen>
        <Empty title="Nada para revisar" text="Volvé a importar el plan." action={<Button title="Importar" onPress={() => router.replace('/import')} />} />
      </Screen>
    );
  }

  const total = draft.blocks.reduce((n, b) => n + b.exercises.length, 0);
  const doubtful = draft.blocks.reduce((n, b) => n + b.exercises.filter((e) => (e.confidence ?? 1) < LOW_CONFIDENCE).length, 0);

  const setBlock = (key: string, patch: Partial<DraftBlock>) =>
    setDraft((d) => d && { ...d, blocks: d.blocks.map((b) => (b.key === key ? { ...b, ...patch } : b)) });
  const setExercise = (bKey: string, eKey: string, patch: Partial<DraftExercise>) =>
    setDraft((d) => d && {
      ...d,
      blocks: d.blocks.map((b) => b.key !== bKey ? b : { ...b, exercises: b.exercises.map((e) => (e.key === eKey ? { ...e, ...patch, confidence: 1 } : e)) }),
    });

  async function save() {
    if (!draft) return;
    const bad = draft.blocks.flatMap((b) => b.exercises.filter((e) => e.name.trim() && !parseScheme(e.scheme, e.sets).valid).map((e) => e.name));
    if (bad.length) return Alert.alert('Revisá las repeticiones', `No entiendo el esquema de: ${bad.join(', ')}`);
    setSaving(true);
    try {
      const r = await saveDraftRoutine(draft, { jobId: initial?.jobId, activate });
      clearDraft();
      await qc.invalidateQueries();
      router.replace(`/routine/${r.id}`);
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="x" label="Descartar importación" onPress={() => Alert.alert('Descartar', '¿Descartás lo importado?', [
          { text: 'Cancelar', style: 'cancel' }, { text: 'Descartar', style: 'destructive', onPress: () => { clearDraft(); router.back(); } }])} />
        <Label>Revisión</Label>
      </Row>
      <Display size={36}>Revisá lo que leímos</Display>
      <Body color={colors.muted}>
        {draft.blocks.length} bloques · {total} ejercicios.
        {doubtful > 0 ? ` Marcamos ${doubtful} que conviene revisar.` : ' Corregí lo que haga falta antes de guardar.'}
      </Body>

      <Field label="Nombre del mes o mesociclo" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} />

      {draft.blocks.map((b) => (
        <View key={b.key} style={{ gap: 12, marginTop: 8 }}>
          <View style={{ borderTopWidth: 3, borderTopColor: colors.ink, paddingTop: 10, gap: 10 }}>
            <Row>
              <View style={{ flex: 1 }}>
                <Field label="Bloque" value={b.name} onChangeText={(name) => setBlock(b.key, { name })} />
              </View>
              <View style={{ paddingTop: 22 }}>
                <IconButton icon="trash" label={`Quitar bloque ${b.name}`} onPress={() => setDraft({ ...draft, blocks: draft.blocks.filter((x) => x.key !== b.key) })} />
              </View>
            </Row>
            <PillTabs<BlockKind> items={[{ key: 'warmup', label: 'Calentamiento / core' }, { key: 'day', label: 'Día' }]} value={b.kind} onChange={(kind) => setBlock(b.key, { kind })} />
          </View>

          {b.exercises.map((e) => {
            const low = (e.confidence ?? 1) < LOW_CONFIDENCE;
            const parsed = parseScheme(e.scheme, e.sets);
            return (
              <Card key={e.key} style={low ? { borderWidth: 2, borderColor: colors.accent } : undefined}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Label color={low ? colors.accent : undefined}>{low ? 'Revisar esta lectura' : 'Ejercicio'}</Label>
                  <IconButton icon="trash" label={`Quitar ${e.name}`} size={36} onPress={() => setBlock(b.key, { exercises: b.exercises.filter((x) => x.key !== e.key) })} />
                </Row>
                {e.original && e.original !== e.name ? <Body size={13} color={colors.muted}>Decía: “{e.original}”</Body> : null}
                <Field label="Nombre" value={e.name} onChangeText={(name) => setExercise(b.key, e.key, { name })} />
                <Row style={{ alignItems: 'flex-start' }}>
                  <View style={{ flex: 2 }}>
                    <Field label="Repeticiones" value={e.scheme} onChangeText={(scheme) => setExercise(b.key, e.key, { scheme })} autoCapitalize="none"
                      error={parsed.valid ? null : 'Ej.: 12-10-8-8 o 4x10'} hint={parsed.valid ? formatReps(parsed.reps) : undefined} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Series" value={e.sets ? String(e.sets) : ''} keyboardType="number-pad" onChangeText={(t) => setExercise(b.key, e.key, { sets: Number(t) || 0 })} />
                  </View>
                </Row>
                <Field label="Notas" value={e.notes} onChangeText={(notes) => setExercise(b.key, e.key, { notes })} multiline style={{ minHeight: 72 }} />
              </Card>
            );
          })}
          <Button title="Agregar ejercicio" icon="plus" variant="soft" size="md"
            onPress={() => setBlock(b.key, { exercises: [...b.exercises, { key: newKey(), name: '', scheme: '', sets: 0, notes: '' }] })} />
        </View>
      ))}

      <Button title="Agregar bloque" icon="plus" variant="soft"
        onPress={() => setDraft({ ...draft, blocks: [...draft.blocks, { key: newKey(), kind: 'day', name: `Día ${draft.blocks.filter((x) => x.kind === 'day').length + 1}`, exercises: [] }] })} />

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body weight="semibold" style={{ flex: 1 }}>Usarla como rutina activa</Body>
          <Switch value={activate} onValueChange={setActivate} trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg} accessibilityLabel="Usarla como rutina activa" />
        </Row>
        <Body size={14} color={colors.muted}>Al guardar buscamos el video de técnica de cada ejercicio.</Body>
      </Card>
      <Button title="Guardar rutina" icon="check" onPress={save} loading={saving} />
    </Screen>
  );
}
