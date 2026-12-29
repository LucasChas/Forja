import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  BODY_FIELDS, POSES, addPhoto, deleteBodyMetric, deletePhoto, listBodyMetrics, listPhotos, saveBodyMetric,
  type BodyField, type BodyMetric, type Pose, type ProgressPhoto,
} from '@/lib/body';
import { localDay } from '@/lib/api';
import { HealthImport } from '@/components/HealthImport';
import { writeWeight } from '@/lib/health';
import { fmtW, fromUnit, toUnit, useUnit } from '@/lib/units';
import { parseDecimal } from '@/lib/text';
import { Body, Button, Card, Display, ErrorBox, Field, IconButton, Label, Loading, PillTabs, PressableScale, Row, Screen } from '@/components/ui';
import { ProgressChart } from '@/components/ProgressChart';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

const fmt1 = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: '2-digit' });

export default function BodyScreen() {
  const { colors } = useTheme();
  const unit = useUnit();
  const qc = useQueryClient();
  const metrics = useQuery({ queryKey: ['body'], queryFn: listBodyMetrics });
  const photos = useQuery({ queryKey: ['photos'], queryFn: listPhotos });

  if (metrics.isLoading) return <Loading />;
  const list = metrics.data ?? [];
  const today = localDay(new Date());
  const todayRow = list.find((m) => m.measured_on === today);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      </Row>
      <Display size={40}>Cuerpo</Display>
      <Body color={colors.muted}>Peso, medidas y fotos. Pesate y medite a la misma hora (ideal: en ayunas) para comparar bien.</Body>
      {metrics.error ? <ErrorBox error={metrics.error} onRetry={metrics.refetch} /> : null}
      <HealthImport existing={list} onDone={() => qc.invalidateQueries({ queryKey: ['body'] })} />

      <TodayForm key={todayRow?.id ?? 'new'} initial={todayRow} unit={unit}
        onSaved={() => qc.invalidateQueries({ queryKey: ['body'] })} />

      {list.length ? <Evolution list={list} unit={unit} /> : null}
      {list.length ? <History list={list} unit={unit} onDelete={(id) => deleteBodyMetric(id).then(() => qc.invalidateQueries({ queryKey: ['body'] }))} /> : null}

      <Photos query={photos} onChange={() => qc.invalidateQueries({ queryKey: ['photos'] })} />
    </Screen>
  );
}

function TodayForm({ initial, unit, onSaved }: { initial?: BodyMetric; unit: 'kg' | 'lb'; onSaved: () => void }) {
  const { colors } = useTheme();
  const [values, setValues] = useState<Record<BodyField, string>>(() => {
    const v = {} as Record<BodyField, string>;
    for (const f of BODY_FIELDS) {
      const n = initial?.[f.key];
      v[f.key] = n == null ? '' : f.unit === 'weight' ? fmtW(n) : fmt1(n);
    }
    return v;
  });
  const [more, setMore] = useState(!!initial && BODY_FIELDS.some((f) => f.key !== 'weight_kg' && initial[f.key] != null));
  const save = useMutation({
    mutationFn: async () => {
      const out: Partial<Record<BodyField, number | null>> = {};
      for (const f of BODY_FIELDS) {
        const n = parseDecimal(values[f.key]);
        out[f.key] = n == null ? null : f.unit === 'weight' ? fromUnit(n) : n;
      }
      if (Object.values(out).every((x) => x == null)) throw new Error('Anotá al menos el peso o una medida.');
      const day = localDay(new Date());
      await saveBodyMetric(day, out);
      if (out.weight_kg != null) void writeWeight(out.weight_kg, day); // también a Samsung Health, si está conectado
    },
    onSuccess: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); onSaved(); },
    onError: (e) => Alert.alert('No se guardó', e instanceof Error ? e.message : String(e)),
  });
  const shown = more ? BODY_FIELDS : BODY_FIELDS.filter((f) => f.key === 'weight_kg');
  return (
    <Card style={{ gap: 12 }}>
      <Label>{initial ? 'Hoy (ya anotaste, podés corregir)' : 'Anotar hoy'}</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {shown.map((f) => (
          <View key={f.key} style={{ width: f.key === 'weight_kg' ? '100%' : '47%' }}>
            <Field label={`${f.label} (${f.unit === 'weight' ? unit : f.unit})`} value={values[f.key]} keyboardType="decimal-pad"
              style={{ backgroundColor: colors.bg }} onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))} />
          </View>
        ))}
      </View>
      {!more ? <Button title="Agregar medidas (cintura, brazo…)" icon="plus" variant="soft" size="md" onPress={() => setMore(true)} /> : null}
      <Button title="Guardar" icon="check" variant="ink" size="md" loading={save.isPending} onPress={() => save.mutate()} />
    </Card>
  );
}

function Evolution({ list, unit }: { list: BodyMetric[]; unit: 'kg' | 'lb' }) {
  const { colors } = useTheme();
  const available = BODY_FIELDS.filter((f) => list.some((m) => m[f.key] != null));
  const [field, setField] = useState<BodyField>(available[0]?.key ?? 'weight_kg');
  const f = BODY_FIELDS.find((x) => x.key === field)!;
  const rows = list.filter((m) => m[field] != null);
  const conv = (n: number) => (f.unit === 'weight' ? toUnit(n) ?? n : n);
  const points = rows.map((m) => ({ date: `${m.measured_on}T12:00:00`, value: conv(m[field]!) }));
  const suffix = f.unit === 'weight' ? unit : f.unit;
  const first = points[0]?.value, last = points.at(-1)?.value;
  const delta = first != null && last != null && points.length > 1 ? last - first : null;
  if (!available.length) return null;
  return (
    <Card style={{ gap: 12 }}>
      <Label>Evolución</Label>
      {available.length > 1 ? (
        <PillTabs items={available.map((x) => ({ key: x.key, label: x.label }))} value={field} onChange={setField} />
      ) : null}
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Display size={36}>{last != null ? `${fmt1(last)} ${suffix}` : '–'}</Display>
        {delta != null ? (
          <Body weight="semibold" color={colors.muted}>{delta > 0 ? '+' : ''}{fmt1(delta)} {suffix} desde {shortDay(rows[0].measured_on)}</Body>
        ) : null}
      </Row>
      {points.length > 1 ? <ProgressChart points={points} label={`Evolución de ${f.label}`} /> : (
        <Body size={13} color={colors.muted}>Con dos registros o más vas a ver el gráfico.</Body>
      )}
    </Card>
  );
}

function History({ list, unit, onDelete }: { list: BodyMetric[]; unit: 'kg' | 'lb'; onDelete: (id: string) => void }) {
  const { colors } = useTheme();
  const recent = [...list].reverse().slice(0, 8);
  return (
    <View style={{ gap: 8 }}>
      <Label style={{ paddingHorizontal: 4 }}>Registros</Label>
      {recent.map((m) => {
        const parts = BODY_FIELDS.filter((f) => m[f.key] != null)
          .map((f) => `${f.label} ${f.unit === 'weight' ? `${fmtW(m[f.key])} ${unit}` : `${fmt1(m[f.key]!)} ${f.unit}`}`);
        return (
          <Row key={m.id} style={{ backgroundColor: colors.block, borderRadius: radius.lg, padding: 12, gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Body weight="semibold">{shortDay(m.measured_on)}</Body>
              <Body size={13} color={colors.muted}>{parts.join(' · ')}</Body>
            </View>
            <IconButton icon="trash" size={36} label={`Borrar registro del ${shortDay(m.measured_on)}`}
              onPress={() => Alert.alert('Borrar registro', `Se borra lo anotado el ${shortDay(m.measured_on)}.`, [
                { text: 'Cancelar', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: () => onDelete(m.id) },
              ])} />
          </Row>
        );
      })}
    </View>
  );
}

function Photos({ query, onChange }: { query: { data?: ProgressPhoto[]; isLoading: boolean; error: unknown; refetch: () => void }; onChange: () => void }) {
  const { colors } = useTheme();
  const [pose, setPose] = useState<Pose>('front');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => (query.data ?? []).filter((p) => p.pose === pose), [query.data, pose]);
  const compare = picked.map((id) => all.find((p) => p.id === id)).filter((p): p is ProgressPhoto => !!p)
    .sort((a, b) => a.taken_on.localeCompare(b.taken_on));

  async function add(fromCamera: boolean) {
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permiso necesario', 'Habilitalo en los ajustes del teléfono.');
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    const r = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled) return;
    setBusy(true);
    try {
      await addPhoto(r.assets[0].uri, r.assets[0].mimeType ?? 'image/jpeg', pose);
      onChange();
    } catch (e) {
      Alert.alert('No se subió la foto', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string) {
    Haptics.selectionAsync().catch(() => {});
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-2)));
  }

  return (
    <View style={{ gap: 10 }}>
      <Label style={{ paddingHorizontal: 4 }}>Fotos de progreso</Label>
      <Body size={13} color={colors.muted}>Privadas: solo las ves vos. Tocá dos para compararlas.</Body>
      <PillTabs items={POSES.map((p) => ({ key: p.key, label: p.label }))} value={pose} onChange={(p) => { setPose(p); setPicked([]); }} />
      <Row style={{ gap: 8 }}>
        <Button title="Sacar foto" icon="camera" size="md" variant="soft" style={{ flex: 1 }} loading={busy} onPress={() => add(true)} />
        <Button title="De la galería" icon="upload" size="md" variant="soft" style={{ flex: 1 }} disabled={busy} onPress={() => add(false)} />
      </Row>
      {query.error ? <ErrorBox error={query.error} onRetry={query.refetch} /> : null}

      {compare.length === 2 ? (
        <Card style={{ gap: 8 }}>
          <Label>Antes / después</Label>
          <Row style={{ gap: 8 }}>
            {compare.map((p) => (
              <View key={p.id} style={{ flex: 1, gap: 4 }}>
                {p.url ? <Image source={{ uri: p.url }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md }} resizeMode="cover" /> : null}
                <Body size={13} weight="semibold" style={{ textAlign: 'center' }}>{shortDay(p.taken_on)}</Body>
              </View>
            ))}
          </Row>
          <Body size={12} color={colors.muted} style={{ textAlign: 'center' }}>
            {Math.round((Date.parse(compare[1].taken_on) - Date.parse(compare[0].taken_on)) / 86400_000)} días de diferencia
          </Body>
        </Card>
      ) : null}

      {query.isLoading ? <Loading /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {all.map((p) => {
          const on = picked.includes(p.id);
          return (
            <Pressable key={p.id} onPress={() => toggle(p.id)}
              onLongPress={() => Alert.alert('Borrar foto', `Foto del ${shortDay(p.taken_on)}.`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Borrar', style: 'destructive', onPress: () => deletePhoto(p).then(onChange).catch((e) => Alert.alert('No se borró', String(e))) },
              ])}
              accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Foto del ${shortDay(p.taken_on)}. Mantené apretado para borrar.`}
              style={{ width: '31.5%', borderRadius: radius.md, overflow: 'hidden', borderWidth: 3, borderColor: on ? colors.accent : 'transparent' }}>
              {p.url ? <Image source={{ uri: p.url }} style={{ width: '100%', aspectRatio: 3 / 4 }} resizeMode="cover" /> : <View style={{ aspectRatio: 3 / 4, backgroundColor: colors.block }} />}
              <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.5)', paddingVertical: 2 }}>
                <Body size={11} weight="semibold" color="#FFFFFF" style={{ textAlign: 'center' }}>{shortDay(p.taken_on)}</Body>
              </View>
            </Pressable>
          );
        })}
      </View>
      {!query.isLoading && !all.length && !query.error ? (
        <PressableScale onPress={() => add(true)} style={{ backgroundColor: colors.block, borderRadius: radius.lg, padding: 20, alignItems: 'center' }}>
          <Body color={colors.muted}>Todavía no hay fotos de {POSES.find((x) => x.key === pose)!.label.toLowerCase()}.</Body>
        </PressableScale>
      ) : null}
    </View>
  );
}
