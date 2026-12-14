import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addBlock, deleteBlock, deleteBlockExercise, deleteRoutine, getRoutine, moveBlockExercise, renameRoutine, setActiveRoutine, setSuperset, updateBlock,
} from '@/lib/api';
import { Body, Button, Card, Display, ErrorBox, Field, IconButton, Label, Loading, PillTabs, Row, Screen } from '@/components/ui';
import { ExerciseCard } from '@/components/ExerciseCard';
import { supersetLabels } from '@/lib/superset';
import { useTheme } from '@/providers/ThemeProvider';
import type { Block, BlockKind } from '@/lib/types';

function confirm(title: string, message: string, onOk: () => void) {
  Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive', onPress: onOk }]);
}

export default function RoutineDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['routine', id], queryFn: () => getRoutine(id) });
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  const refresh = () => qc.invalidateQueries();
  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: refresh,
    onError: (e) => Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e)),
  });

  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <Screen><ErrorBox error={q.error ?? 'No encontrada'} onRetry={q.refetch} /></Screen>;
  const r = q.data;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
        <Row>
          <Button title={editMode ? 'Listo' : 'Editar'} icon={editMode ? 'check' : 'edit'} variant={editMode ? 'ink' : 'soft'} size="md"
            onPress={() => setEditMode((v) => !v)} />
          {editMode ? <IconButton icon="trash" label="Eliminar rutina" onPress={() => confirm('Eliminar rutina', `Se borra “${r.name}” con sus bloques. El historial de entrenamientos se conserva.`, () =>
          run.mutate(async () => { await deleteRoutine(r.id); router.back(); }))} /> : null}
        </Row>
      </Row>

      {editingName != null ? (
        <View style={{ gap: 10 }}>
          <Field label="Nombre" value={editingName} onChangeText={setEditingName} autoFocus onSubmitEditing={() => { run.mutate(() => renameRoutine(r.id, editingName.trim() || r.name)); setEditingName(null); }} />
          <Button title="Guardar nombre" variant="ink" size="md" onPress={() => { run.mutate(() => renameRoutine(r.id, editingName.trim() || r.name)); setEditingName(null); }} />
        </View>
      ) : (
        <Row style={{ alignItems: 'flex-start' }}>
          <Display size={40} style={{ flex: 1 }}>{r.name}</Display>
          <IconButton icon="edit" label="Renombrar rutina" onPress={() => setEditingName(r.name)} />
        </Row>
      )}

      {r.is_active ? (
        <Body color={colors.muted}>Es tu rutina activa: aparece en “Hoy”.</Body>
      ) : (
        <Button title="Usar como rutina activa" variant="ink" size="md" onPress={() => run.mutate(() => setActiveRoutine(r.id))} />
      )}

      {r.routine_blocks.map((b) => (
        <BlockSection key={b.id} block={b} editMode={editMode} onMutate={(fn) => run.mutate(fn)} />
      ))}

      {editMode ? (
        <Button title="Agregar bloque" icon="plus" variant="soft"
          onPress={() => run.mutate(() => addBlock(r.id, 'day', `Día ${r.routine_blocks.filter((b) => b.kind === 'day').length + 1}`, r.routine_blocks.length))} />
      ) : (
        <Body size={13} color={colors.muted} style={{ textAlign: 'center' }}>Tocá “Editar” para agregar, ordenar o quitar ejercicios y bloques.</Body>
      )}
    </Screen>
  );
}

function BlockSection({ block, editMode, onMutate }: { block: Block; editMode: boolean; onMutate: (fn: () => Promise<unknown>) => void }) {
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(block.name);
  const items = block.block_exercises;
  const tags = supersetLabels(items);

  return (
    <View style={{ gap: 12, marginTop: 12 }}>
      {editing && editMode ? (
        <Card>
          <Field label="Nombre del bloque" value={name} onChangeText={setName} />
          <PillTabs<BlockKind> items={[{ key: 'warmup', label: 'Calentamiento / core' }, { key: 'day', label: 'Día de entrenamiento' }]}
            value={block.kind} onChange={(kind) => onMutate(() => updateBlock(block.id, { kind }))} />
          <Row>
            <Button title="Guardar" variant="ink" size="md" style={{ flex: 1 }} onPress={() => { onMutate(() => updateBlock(block.id, { name: name.trim() || block.name })); setEditing(false); }} />
            <Button title="Eliminar bloque" variant="danger" size="md" style={{ flex: 1 }} onPress={() =>
              confirm('Eliminar bloque', `Se borra “${block.name}” y sus ${items.length} ejercicios.`, () => onMutate(() => deleteBlock(block.id)))} />
          </Row>
        </Card>
      ) : (
        <Row style={{ justifyContent: 'space-between', borderTopWidth: 3, borderTopColor: colors.ink, paddingTop: 10 }}>
          <View style={{ flex: 1 }}>
            <Label>{block.kind === 'warmup' ? 'Calentamiento / core' : 'Día'}</Label>
            <Display size={28}>{block.name}</Display>
          </View>
          {editMode ? <IconButton icon="edit" label={`Editar bloque ${block.name}`} onPress={() => setEditing(true)} /> : null}
        </Row>
      )}

      {items.map((be, i) => (
        <ExerciseCard key={be.id} item={be} index={i} tag={tags[i]}
          footer={!editMode ? undefined : (
            <View style={{ gap: 8 }}>
            {i < items.length - 1 ? (
              <Button title={be.superset_next ? 'Separar del siguiente' : 'Superserie con el siguiente'} icon={be.superset_next ? 'x' : 'plus'}
                variant="soft" size="md" onPress={() => onMutate(() => setSuperset(be.id, !be.superset_next))} />
            ) : null}
            <Row style={{ justifyContent: 'flex-end' }}>
              <IconButton icon="arrowUp" label="Subir" size={40} onPress={() => onMutate(() => moveBlockExercise(items, i, i - 1))} />
              <IconButton icon="arrowDown" label="Bajar" size={40} onPress={() => onMutate(() => moveBlockExercise(items, i, i + 1))} />
              <IconButton icon="edit" label={`Editar ${be.exercise.name}`} size={40}
                onPress={() => router.push({ pathname: '/exercise/edit', params: { id: be.id, blockId: block.id } })} />
              <IconButton icon="trash" label={`Eliminar ${be.exercise.name}`} size={40}
                onPress={() => confirm('Eliminar ejercicio', `Se quita “${be.exercise.name}” de ${block.name}.`, () => onMutate(() => deleteBlockExercise(be.id)))} />
            </Row>
            </View>
          )}
        />
      ))}
      {editMode ? (
        <Button title="Agregar ejercicio" icon="plus" variant="soft" size="md"
          onPress={() => router.push({ pathname: '/exercise/edit', params: { blockId: block.id, position: String(items.length) } })} />
      ) : null}
    </View>
  );
}
