import { useState } from 'react';
import { Image, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { autoAssignVideo, getBlockExercise, saveBlockExercise, setExerciseEquipment } from '@/lib/api';
import { EQUIPMENT, baseOf, equipmentOf, inferEquipment, type Equipment } from '@/lib/equipment';
import { EquipmentPicker } from '@/components/EquipmentPicker';
import { parseScheme, formatParts, hasCompound } from '@/lib/reps';
import { Body, Button, Card, Display, Field, IconButton, Label, Loading, Row, Screen } from '@/components/ui';
import { openVideo } from '@/components/ExerciseCard';
import type { BlockExercise } from '@/lib/types';
import { useTheme } from '@/providers/ThemeProvider';

export default function EditExercise() {
  const { id, blockId, position } = useLocalSearchParams<{ id?: string; blockId: string; position?: string }>();
  const existing = useQuery({ queryKey: ['blockExercise', id], queryFn: () => getBlockExercise(id!), enabled: !!id });
  if (id && existing.isLoading) return <Loading />;
  return <ExerciseForm id={id} blockId={blockId} position={position} existing={existing.data} />;
}

function ExerciseForm({ id, blockId, position, existing }: {
  id?: string; blockId: string; position?: string; existing?: BlockExercise;
}) {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const [name, setName] = useState(existing?.exercise.name ?? '');
  const [scheme, setScheme] = useState(existing?.scheme ?? '');
  const [sets, setSets] = useState(existing ? String(existing.reps.length) : '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  // null = todavía no se eligió: se deduce del nombre mientras se escribe.
  const [gear, setGear] = useState<{ equipment: Equipment; base: number } | null>(
    existing?.exercise.equipment ? { equipment: equipmentOf(existing.exercise), base: baseOf(existing.exercise) } : null,
  );
  const shownEquipment = gear?.equipment ?? inferEquipment(name);
  const shownBase = gear?.base ?? EQUIPMENT[shownEquipment].defaultBase ?? 0;
  const [saving, setSaving] = useState<null | 'saving' | 'video'>(null);
  const [error, setError] = useState<string | null>(null);

  const parsed = parseScheme(scheme, Number(sets) || undefined);

  async function save() {
    setError(null);
    if (!name.trim()) return setError('Escribí el nombre del ejercicio.');
    if (!parsed.valid || parsed.reps.length === 0) return setError('Indicá las series: por ejemplo 12-10-8-8 o 4x10.');
    setSaving('saving');
    try {
      const exercise = await saveBlockExercise({
        id, blockId, name, scheme, sets: Number(sets) || undefined, notes,
        position: existing?.position ?? Number(position ?? 0),
      });
      if (gear) {
        await setExerciseEquipment(exercise.id, gear.equipment, EQUIPMENT[gear.equipment].perSide ? gear.base : null);
      }
      setSaving('video');
      // Busca el video de técnica si este ejercicio todavía no tiene uno.
      await autoAssignVideo(exercise).catch(() => {});
      await qc.invalidateQueries();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(null);
    }
  }

  const ex = existing?.exercise;

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={36}>{id ? 'Editar ejercicio' : 'Nuevo ejercicio'}</Display>
      <Field label="Ejercicio" value={name} onChangeText={setName} placeholder="Press de banca plano" autoCapitalize="sentences" />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 2 }}>
          <Field label="Repeticiones" value={scheme} onChangeText={setScheme} placeholder="12-10-8-8 o 4x10" autoCapitalize="none" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Series" value={sets} onChangeText={setSets} keyboardType="number-pad" placeholder="auto" />
        </View>
      </Row>
      <Card style={{ padding: 14 }}>
        <Label>Vista previa</Label>
        <Body weight="semibold">
          {parsed.valid && parsed.reps.length > 0
            ? `${parsed.reps.length} series: ${formatParts(parsed.parts)}${parsed.reps.includes(0) ? ' (L = libre)' : ''}`
            : 'Escribí un esquema, por ejemplo 12-10-8-8, 4x10 o 4x12-10.'}
        </Body>
        <Body size={13} color={colors.muted}>
          {parsed.valid && hasCompound(parsed.parts)
            ? 'Las series con “+” son compuestas (drop set o rest-pause): en el entrenamiento anotás reps y peso de cada tramo.'
            : 'Para una serie con dos pesos (drop set) usá “+”: 10-8-6+15-6+15.'}
        </Body>
      </Card>
      <Card>
        <EquipmentPicker equipment={shownEquipment} base={shownBase}
          onChange={(equipment, base) => setGear({ equipment, base: base ?? 0 })} />
        {!gear ? <Body size={12} color={colors.muted}>Elegido según el nombre. Tocá otro tipo si no corresponde.</Body> : null}
      </Card>
      <Field label="Notas del entrenador" value={notes} onChangeText={setNotes} multiline numberOfLines={3} style={{ minHeight: 96 }} placeholder="Tempo, descanso, técnica…" error={error} />

      {ex ? (
        <Card>
          <Label>Video de técnica</Label>
          {ex.youtube_video_id ? (
            <Row style={{ alignItems: 'flex-start' }}>
              <Image source={{ uri: `https://i.ytimg.com/vi/${ex.youtube_video_id}/mqdefault.jpg` }}
                style={{ width: 112, height: 63, borderRadius: 12, backgroundColor: colors.blockStrong }} accessibilityIgnoresInvertColors />
              <Body size={14} numberOfLines={3} style={{ flex: 1 }}>{ex.youtube_title ?? 'Video asignado'}</Body>
            </Row>
          ) : <Body color={colors.muted}>Sin video todavía.</Body>}
          <Row>
            {ex.youtube_video_id ? <Button title="Ver" icon="play" size="md" style={{ flex: 1 }} onPress={() => openVideo(ex.youtube_video_id!)} /> : null}
            <Button title="Cambiar video" variant="soft" size="md" style={{ flex: 1 }} onPress={() => router.push(`/video/${ex.id}`)} />
          </Row>
        </Card>
      ) : (
        <Body size={14} color={colors.muted}>Al guardar buscamos automáticamente un video de técnica en YouTube.</Body>
      )}

      <Button title={saving === 'video' ? 'Buscando video…' : 'Guardar'} onPress={save} loading={!!saving} />
    </Screen>
  );
}
