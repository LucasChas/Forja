import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { addFromCatalog, listExercises, setExerciseEquipment, setExerciseMuscle } from '@/lib/api';
import { CATALOG, type CatalogItem } from '@/lib/catalog';
import { MUSCLES, muscleLabel, muscleOf, type Muscle } from '@/lib/muscles';
import { EQUIPMENT, EQUIPMENT_ORDER, equipmentOf } from '@/lib/equipment';
import { normalizeName } from '@/lib/text';
import { Body, Button, Display, ErrorBox, Field, IconButton, Label, Loading, PillTabs, PressableScale, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';
import type { Exercise } from '@/lib/types';

type Tab = 'mine' | 'catalog';

export default function Library() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['exercises'], queryFn: listExercises });
  const [tab, setTab] = useState<Tab>('mine');
  const [muscle, setMuscle] = useState<Muscle | 'all'>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [adding, setAdding] = useState<string | null>(null);

  const nq = normalizeName(q);
  const mine = useMemo(() => (list.data ?? [])
    .filter((e) => (muscle === 'all' || muscleOf(e) === muscle) && (!nq || e.normalized_name.includes(nq))), [list.data, muscle, nq]);
  const owned = new Set((list.data ?? []).flatMap((e) => [e.normalized_name, normalizeName(e.name)]));
  const catalog = CATALOG.filter((c) => (muscle === 'all' || c.muscle === muscle) && (!nq || normalizeName(c.name).includes(nq)));
  const present = new Set([...(list.data ?? []).map(muscleOf), ...CATALOG.map((c) => c.muscle)]);

  async function add(item: CatalogItem) {
    setAdding(item.name);
    try {
      await addFromCatalog(item);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await qc.invalidateQueries({ queryKey: ['exercises'] });
    } catch (e) {
      Alert.alert('No se agregó', e instanceof Error ? e.message : String(e));
    } finally {
      setAdding(null);
    }
  }

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={40}>Biblioteca</Display>
      <Body color={colors.muted}>Tus ejercicios con su grupo muscular, tipo de carga y tutorial. Sumá otros del catálogo.</Body>
      <PillTabs<Tab> items={[{ key: 'mine', label: `Mis ejercicios (${list.data?.length ?? 0})` }, { key: 'catalog', label: 'Catálogo' }]} value={tab} onChange={setTab} />
      <Field label="Buscar" value={q} onChangeText={setQ} placeholder="Ej.: remo" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {[{ key: 'all' as const, label: 'Todos' }, ...MUSCLES.filter((m) => present.has(m.key))].map((m) => {
          const on = m.key === muscle;
          return (
            <PressableScale key={m.key} onPress={() => setMuscle(m.key)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.block }}>
              <Body size={13} weight="semibold" color={on ? colors.bg : colors.ink}>{m.label}</Body>
            </PressableScale>
          );
        })}
      </ScrollView>

      {list.isLoading ? <Loading /> : null}
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : null}

      {tab === 'mine' ? (
        <View style={{ gap: 8 }}>
          {mine.map((e) => (
            <PressableScale key={e.id} onPress={() => setEditing(e)} accessibilityRole="button" accessibilityLabel={`Editar ${e.name}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.block }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Body weight="semibold">{e.name}</Body>
                <Body size={13} color={colors.muted}>
                  {muscleLabel(muscleOf(e))}{e.muscle_group ? '' : ' (deducido)'} · {EQUIPMENT[equipmentOf(e)].label}
                </Body>
              </View>
              <Icon name={e.youtube_video_id ? 'eye' : 'eyeOff'} color={e.youtube_video_id ? colors.data : colors.muted} size={18} />
              <Icon name="chevronRight" color={colors.muted} size={18} />
            </PressableScale>
          ))}
          {!list.isLoading && !mine.length ? (
            <Body color={colors.muted}>{q || muscle !== 'all' ? 'Nada con ese filtro.' : 'Todavía no tenés ejercicios: sumá del catálogo o importá un plan.'}</Body>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {catalog.map((c) => {
            const has = owned.has(normalizeName(c.name));
            return (
              <Row key={c.name} style={{ padding: 14, borderRadius: radius.lg, backgroundColor: colors.block, gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Body weight="semibold">{c.name}</Body>
                  <Body size={13} color={colors.muted}>{muscleLabel(c.muscle)} · {EQUIPMENT[c.equipment].label}</Body>
                  <Body size={13}>{c.tip}</Body>
                </View>
                {has ? <Body size={13} weight="semibold" color={colors.data}>Ya lo tenés</Body> : (
                  <Button title="Sumar" icon="plus" size="md" variant="soft" loading={adding === c.name} disabled={!!adding} onPress={() => add(c)} />
                )}
              </Row>
            );
          })}
        </View>
      )}

      <EditSheet exercise={editing} onClose={() => setEditing(null)} onSaved={() => qc.invalidateQueries({ queryKey: ['exercises'] })} />
    </Screen>
  );
}

function EditSheet({ exercise, onClose, onSaved }: { exercise: Exercise | null; onClose: () => void; onSaved: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  if (!exercise) return null;
  const current = muscleOf(exercise);
  const eq = equipmentOf(exercise);

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
      Haptics.selectionAsync().catch(() => {});
      onSaved();
      onClose();
    } catch (e) {
      Alert.alert('No se guardó', e instanceof Error ? e.message : String(e));
    }
  }

  const chip = (on: boolean, label: string, onPress: () => void) => (
    <PressableScale key={label} onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.block }}>
      <Body size={14} weight="semibold" color={on ? colors.bg : colors.ink}>{label}</Body>
    </PressableScale>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '85%' }}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 20 + insets.bottom }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Display size={24} style={{ flex: 1 }}>{exercise.name}</Display>
            <IconButton icon="x" label="Cerrar" onPress={onClose} />
          </Row>
          <Label>Grupo muscular</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {MUSCLES.map((m) => chip(m.key === current, m.label, () => run(() => setExerciseMuscle(exercise.id, m.key))))}
          </View>
          <Label>Tipo de carga</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {EQUIPMENT_ORDER.map((k) => chip(k === eq, EQUIPMENT[k].label,
              () => run(() => setExerciseEquipment(exercise.id, k, EQUIPMENT[k].perSide ? exercise.bar_weight_kg ?? (k === 'barbell' ? 20 : 0) : null))))}
          </View>
          <Row style={{ gap: 8 }}>
            <Button title={exercise.youtube_video_id ? 'Ver tutorial' : 'Elegir tutorial'} icon="eye" variant="soft" size="md" style={{ flex: 1 }}
              onPress={() => { onClose(); router.push(`/video/${exercise.id}`); }} />
            <Button title="Progreso" icon="chart" variant="soft" size="md" style={{ flex: 1 }}
              onPress={() => { onClose(); router.push(`/progress/${exercise.id}`); }} />
          </Row>
        </ScrollView>
      </View>
    </Modal>
  );
}
