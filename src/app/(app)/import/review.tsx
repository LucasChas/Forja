import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { rereadSource, saveDraftRoutine } from '@/lib/api';
import { clearDraft, getDraft, newKey, setDraftFromAi } from '@/lib/draftStore';
import { parseScheme, formatParts, hasCompound } from '@/lib/reps';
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
  // Indicaciones para la IA: se acumulan y se mandan completas cada vez que se vuelve a leer.
  const [instructions, setInstructions] = useState(initial?.instructions ?? '');
  const [newInstruction, setNewInstruction] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [rereading, setRereading] = useState(false);
  const generated = initial?.source?.kind === 'generate';

  if (!draft) {
    return (
      <Screen>
        <Empty title="Nada para revisar" text="Volvé a importar el plan." action={<Button title="Importar" onPress={() => router.replace('/import')} />} />
      </Screen>
    );
  }

  const onCard = { backgroundColor: colors.bg };
  const total = draft.blocks.reduce((n, b) => n + b.exercises.length, 0);
  const doubtful = draft.blocks.reduce((n, b) => n + b.exercises.filter((e) => (e.confidence ?? 1) < LOW_CONFIDENCE).length, 0);
  const questions = draft.blocks.reduce((n, b) => n + b.exercises.filter((e) => e.question).length, 0);

  const setBlock = (key: string, patch: Partial<DraftBlock>) =>
    setDraft((d) => d && { ...d, blocks: d.blocks.map((b) => (b.key === key ? { ...b, ...patch } : b)) });
  const setExercise = (bKey: string, eKey: string, patch: Partial<DraftExercise>) =>
    setDraft((d) => d && {
      ...d,
      blocks: d.blocks.map((b) => b.key !== bKey ? b : { ...b, exercises: b.exercises.map((e) => (e.key === eKey ? { ...e, ...patch, confidence: 1 } : e)) }),
    });

  /** Vuelve a leer el archivo con las indicaciones del usuario y reemplaza el borrador. */
  function reread(text: string) {
    const source = initial?.source;
    if (!source || !text.trim()) return;
    const all = [instructions.trim(), text.trim()].filter(Boolean).join('\n');
    Alert.alert('Volver a leer el plan', 'La IA lee todo el plan de nuevo con tus indicaciones. Se pierden los cambios que hiciste en esta pantalla.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Volver a leer', onPress: async () => {
          setRereading(true);
          try {
            const ai = await rereadSource(source, all);
            setDraftFromAi(source, ai, all);
            setDraft(getDraft()?.draft ?? null);
            setInstructions(all);
            setNewInstruction('');
            setAnswers({});
          } catch (e) {
            Alert.alert('No se pudo volver a leer', e instanceof Error ? e.message : String(e));
          } finally {
            setRereading(false);
          }
        },
      },
    ]);
  }

  async function save(force = false) {
    if (!draft) return;
    const pending = draft.blocks.flatMap((b) => b.exercises.filter((e) => e.question));
    if (pending.length && !force) {
      return Alert.alert('Quedan dudas sin confirmar', `La IA tiene ${pending.length} ${pending.length === 1 ? 'pregunta' : 'preguntas'} sin responder (marcadas en rojo). ¿Guardás igual?`, [
        { text: 'Revisar', style: 'cancel' }, { text: 'Guardar igual', onPress: () => save(true) }]);
    }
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
      {questions > 0 ? (
        <Card style={{ borderWidth: 2, borderColor: colors.accent }}>
          <Label color={colors.accent}>La IA necesita que confirmes</Label>
          <Body size={14}>
            {questions === 1 ? 'Hay 1 ejercicio que se puede leer' : `Hay ${questions} ejercicios que se pueden leer`} de más de una forma (por ejemplo, series con dos pesos). Respondé cada pregunta abajo.
          </Body>
        </Card>
      ) : null}
      {instructions ? (
        <Card>
          <Label>Tus indicaciones a la IA</Label>
          <Body size={14} color={colors.muted}>{instructions}</Body>
        </Card>
      ) : null}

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

          {b.exercises.map((e, ei) => {
            const low = (e.confidence ?? 1) < LOW_CONFIDENCE || !!e.question;
            const parsed = parseScheme(e.scheme, e.sets);
            const compound = parsed.valid && hasCompound(parsed.parts);
            return (
              <Card key={e.key} style={low ? { borderWidth: 2, borderColor: colors.accent } : undefined}>
                {e.question ? (
                  <View style={{ backgroundColor: colors.bg, borderRadius: 16, padding: 14, gap: 10 }}>
                    <Label color={colors.accent}>La IA pregunta</Label>
                    <Body weight="semibold">{e.question}</Body>
                    {compound ? (
                      <>
                        <Button title="Sí, es una sola serie" size="md" variant="ink"
                          onPress={() => setExercise(b.key, e.key, { question: undefined })} />
                        <Button title="No, son series separadas" size="md" variant="soft"
                          onPress={() => setExercise(b.key, e.key, {
                            question: undefined, scheme: e.scheme.replace(/\s*\+\s*/g, '-'), sets: parsed.parts.flat().length,
                          })} />
                      </>
                    ) : (
                      <Button title="Está bien así" size="md" variant="soft" onPress={() => setExercise(b.key, e.key, { question: undefined })} />
                    )}
                    {initial?.source && initial.source.kind !== 'copy' ? (
                      <>
                        <Field label="O explicale a la IA cómo es" value={answers[e.key] ?? ''} multiline style={{ minHeight: 64, backgroundColor: colors.block }}
                          onChangeText={(t) => setAnswers((a) => ({ ...a, [e.key]: t }))}
                          placeholder="Ej.: son 6 reps pesadas y sin descanso 15 con menos peso" />
                        <Button title="Volver a leer con esta indicación" icon="sparkle" size="md" variant="soft" loading={rereading}
                          onPress={() => reread(`Sobre "${e.original || e.name}" (${e.scheme}): ${answers[e.key] ?? ''}`)} />
                      </>
                    ) : null}
                  </View>
                ) : null}
                <Row style={{ justifyContent: 'space-between' }}>
                  <Label color={low ? colors.accent : undefined}>{low ? 'Revisar esta lectura' : 'Ejercicio'}</Label>
                  <IconButton icon="trash" label={`Quitar ${e.name}`} size={36} onPress={() => setBlock(b.key, { exercises: b.exercises.filter((x) => x.key !== e.key) })} />
                </Row>
                {e.original && e.original !== e.name ? <Body size={13} color={colors.muted}>Decía: “{e.original}”</Body> : null}
                <Field label="Nombre" value={e.name} onChangeText={(name) => setExercise(b.key, e.key, { name })} style={onCard} />
                <Row style={{ alignItems: 'flex-start' }}>
                  <View style={{ flex: 2 }}>
                    <Field label="Repeticiones" value={e.scheme} onChangeText={(scheme) => setExercise(b.key, e.key, { scheme })} autoCapitalize="none" style={onCard}
                      error={parsed.valid ? null : 'Ej.: 12-10-8-8, 4x10 o 10-8-6+15'}
                      hint={parsed.valid ? `${formatParts(parsed.parts)}${compound ? ' · + = misma serie, otro peso' : ''}` : undefined} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Series" value={e.sets ? String(e.sets) : ''} keyboardType="number-pad" style={onCard} onChangeText={(t) => setExercise(b.key, e.key, { sets: Number(t) || 0 })} />
                  </View>
                </Row>
                <Field label="Notas" value={e.notes} onChangeText={(notes) => setExercise(b.key, e.key, { notes })} multiline style={[onCard, { minHeight: 72 }]} />
                {ei < b.exercises.length - 1 ? (
                  <Row style={{ justifyContent: 'space-between', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Body size={14} weight="semibold">Superserie con el siguiente</Body>
                      <Body size={12} color={colors.muted}>Se hacen seguidos, sin descanso entre ellos.</Body>
                    </View>
                    <Switch value={!!e.superset} onValueChange={(superset) => setExercise(b.key, e.key, { superset })}
                      trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg} accessibilityLabel={`Superserie de ${e.name} con el siguiente`} />
                  </Row>
                ) : null}
              </Card>
            );
          })}
          <Button title="Agregar ejercicio" icon="plus" variant="soft" size="md"
            onPress={() => setBlock(b.key, { exercises: [...b.exercises, { key: newKey(), name: '', scheme: '', sets: 0, notes: '' }] })} />
        </View>
      ))}

      <Button title="Agregar bloque" icon="plus" variant="soft"
        onPress={() => setDraft({ ...draft, blocks: [...draft.blocks, { key: newKey(), kind: 'day', name: `Día ${draft.blocks.filter((x) => x.kind === 'day').length + 1}`, exercises: [] }] })} />

      {initial?.source && initial.source.kind !== 'copy' ? (
        <Card>
          <Label>{generated ? '¿Querés cambiar algo?' : '¿La IA leyó algo mal?'}</Label>
          <Body size={14} color={colors.muted}>
            {generated
              ? 'Pedile cambios y arma el plan de nuevo. Ej.: “sin sentadilla con barra”, “más trabajo de glúteos”, “días de 45 minutos”.'
              : 'Escribile cómo es y vuelve a leer el plan completo. Ej.: “los (6+15) son drop sets”, “Rusos son 3 series de 12”.'}
          </Body>
          <Field label="Indicación para la IA" value={newInstruction} onChangeText={setNewInstruction} multiline style={[onCard, { minHeight: 72 }]} />
          <Button title={generated ? 'Volver a armar el plan' : 'Volver a leer el plan'} icon="sparkle" variant="soft" size="md" loading={rereading} onPress={() => reread(newInstruction)} />
        </Card>
      ) : null}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body weight="semibold" style={{ flex: 1 }}>Usarla como rutina activa</Body>
          <Switch value={activate} onValueChange={setActivate} trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg} accessibilityLabel="Usarla como rutina activa" />
        </Row>
        <Body size={14} color={colors.muted}>Al guardar buscamos el video de técnica de cada ejercicio.</Body>
      </Card>
      <Button title="Guardar rutina" icon="check" onPress={() => save()} loading={saving} />
    </Screen>
  );
}
