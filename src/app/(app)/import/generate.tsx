import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { generateRoutine, type GenerateParams } from '@/lib/api';
import { setDraftFromAi } from '@/lib/draftStore';
import { Body, Button, Card, Display, Field, IconButton, Label, PressableScale, Screen } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

const GOALS = ['Ganar músculo', 'Ganar fuerza', 'Bajar grasa', 'Salud y bienestar'];
const LEVELS = ['Principiante', 'Intermedio', 'Avanzado'];
const DAYS = [2, 3, 4, 5, 6];
const MINUTES = [45, 60, 75, 90];
const EQUIPMENT = ['Gimnasio completo', 'Mancuernas y banco', 'Casa (peso corporal y bandas)'];

function Chips<T extends string | number>({ label, options, value, onChange, format }: {
  label: string; options: T[]; value: T; onChange: (v: T) => void; format?: (v: T) => string;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = o === value;
          return (
            <PressableScale key={String(o)} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.bg }}>
              <Body size={14} weight="semibold" color={on ? colors.bg : colors.ink}>{format ? format(o) : String(o)}</Body>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

export default function GenerateRoutine() {
  const { colors } = useTheme();
  const [goal, setGoal] = useState(GOALS[0]);
  const [level, setLevel] = useState(LEVELS[1]);
  const [days, setDays] = useState(4);
  const [minutes, setMinutes] = useState(60);
  const [equipment, setEquipment] = useState(EQUIPMENT[0]);
  const [focus, setFocus] = useState('');
  const [limits, setLimits] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    const params: GenerateParams = { goal, level, days, minutes, equipment, focus: focus.trim() || undefined, limits: limits.trim() || undefined };
    try {
      const result = await generateRoutine(params);
      setDraftFromAi({ kind: 'generate', params }, result);
      router.replace('/import/review');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={40}>Rutina con IA</Display>
      <Body color={colors.muted}>Contanos qué buscás y la IA arma un plan. Antes de guardarlo lo revisás y lo podés cambiar todo.</Body>
      <Card style={{ gap: 18 }}>
        <Chips label="Objetivo" options={GOALS} value={goal} onChange={setGoal} />
        <Chips label="Nivel" options={LEVELS} value={level} onChange={setLevel} />
        <Chips label="Días por semana" options={DAYS} value={days} onChange={setDays} />
        <Chips label="Tiempo por sesión" options={MINUTES} value={minutes} onChange={setMinutes} format={(m) => `${m} min`} />
        <Chips label="Dónde entrenás" options={EQUIPMENT} value={equipment} onChange={setEquipment} />
        <Field label="Músculos a priorizar (opcional)" value={focus} onChangeText={setFocus} style={{ backgroundColor: colors.bg }}
          placeholder="Ej.: glúteos y espalda" />
        <Field label="Lesiones o limitaciones (opcional)" value={limits} onChangeText={setLimits} style={{ backgroundColor: colors.bg }}
          placeholder="Ej.: me molesta el hombro derecho" />
      </Card>
      {error ? <Card style={{ borderWidth: 1, borderColor: colors.danger }}><Body color={colors.danger}>{error}</Body></Card> : null}
      {busy ? <Body weight="semibold" color={colors.data}>Armando tu rutina… puede tardar unos segundos.</Body> : null}
      <Button title="Armar mi rutina" icon="sparkle" loading={busy} onPress={run} />
      <Body size={12} color={colors.muted}>Es una sugerencia general, no reemplaza a un profesional. Si tenés una lesión, consultá antes.</Body>
    </Screen>
  );
}
