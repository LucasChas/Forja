import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Body, Button, Display, Field, IconButton, PressableScale, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import { ensureExercise, listExercises } from '@/lib/api';
import { normalizeName } from '@/lib/text';
import type { Exercise } from '@/lib/types';

/** Hoja para cambiar un ejercicio en el momento (máquina ocupada, molestia…): elegís otro de tu lista o escribís uno nuevo. */
export function SwapExercise({ visible, current, onClose, onPick }: {
  visible: boolean; current: string;
  onClose: () => void; onPick: (exercise: Exercise, alsoRoutine: boolean) => Promise<void>;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const list = useQuery({ queryKey: ['exercises'], queryFn: listExercises, enabled: visible });
  const [q, setQ] = useState('');
  const [alsoRoutine, setAlsoRoutine] = useState(false);
  const [busy, setBusy] = useState(false);

  const nq = normalizeName(q);
  const matches = useMemo(
    () => (list.data ?? []).filter((e) => e.name !== current && (!nq || e.normalized_name.includes(nq))).slice(0, 30),
    [list.data, nq, current],
  );
  const exact = (list.data ?? []).some((e) => e.normalized_name === nq);

  async function pick(get: () => Promise<Exercise>) {
    setBusy(true);
    try {
      await onPick(await get(), alsoRoutine);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={() => { setQ(''); setAlsoRoutine(false); }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Cerrar" />
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '85%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 20 + insets.bottom }} keyboardShouldPersistTaps="handled">
            <Row style={{ justifyContent: 'space-between' }}>
              <Display size={28}>Cambiar ejercicio</Display>
              <IconButton icon="x" label="Cerrar" onPress={onClose} />
            </Row>
            <Body size={13} color={colors.muted}>En lugar de “{current}”. Se mantienen las series y reps del plan.</Body>
            <Field label="Buscar o escribir uno nuevo" value={q} onChangeText={setQ} autoCapitalize="sentences" placeholder="Ej.: Press con mancuernas" />

            <Row style={{ justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Body size={14} weight="semibold">También en la rutina</Body>
                <Body size={12} color={colors.muted}>Si está apagado, el cambio es solo por hoy.</Body>
              </View>
              <Switch value={alsoRoutine} onValueChange={setAlsoRoutine} trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg}
                accessibilityLabel="Cambiar también en la rutina" />
            </Row>

            {busy || list.isLoading ? <ActivityIndicator color={colors.ink} /> : null}
            {q.trim() && !exact ? (
              <Button title={`Usar “${q.trim()}”`} icon="plus" variant="ink" size="md" disabled={busy}
                onPress={() => pick(() => ensureExercise(q.trim()))} />
            ) : null}
            <View style={{ gap: 6 }}>
              {matches.map((e) => (
                <PressableScale key={e.id} disabled={busy} onPress={() => pick(async () => e)} accessibilityRole="button"
                  style={{ backgroundColor: colors.block, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14 }}>
                  <Body weight="semibold">{e.name}</Body>
                </PressableScale>
              ))}
              {!list.isLoading && !matches.length && !q.trim() ? (
                <Body size={13} color={colors.muted}>Todavía no tenés otros ejercicios guardados: escribí el nombre.</Body>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
