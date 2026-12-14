import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getSharedRoutine } from '@/lib/social';
import { setDraftFromAi } from '@/lib/draftStore';
import { Body, Button, Card, Display, Empty, ErrorBox, IconButton, Label, Loading, Screen } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';
import type { AiRoutine } from '@/lib/api';

/** Rutina que alguien compartió por link: se ve y se guarda como copia propia. */
export default function SharedRoutine() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['shared', token], queryFn: () => getSharedRoutine(token), retry: 0 });

  if (q.isLoading) return <Loading />;
  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {!q.error && !q.data ? <Empty title="Link vencido" text="Esta rutina ya no está compartida o el link está incompleto." /> : null}
      {q.data ? <Preview routine={q.data.snapshot} owner={q.data.owner} colors={colors} /> : null}
    </Screen>
  );
}

export function Preview({ routine, owner, colors, onSave, saveLabel = 'Guardar en mis rutinas' }: {
  routine: AiRoutine; owner: string; colors: { muted: string }; onSave?: () => void; saveLabel?: string;
}) {
  const save = onSave ?? (() => {
    setDraftFromAi({ kind: 'copy' }, routine);
    router.replace('/import/review');
  });
  const count = routine.blocks.reduce((a, b) => a + b.exercises.length, 0);
  return (
    <>
      <Label>Rutina de {owner}</Label>
      <Display size={36}>{routine.name}</Display>
      <Body color={colors.muted}>{routine.blocks.length} bloques · {count} ejercicios. Se guarda como una copia tuya: podés cambiarla sin afectar la original.</Body>
      <Button title={saveLabel} icon="check" onPress={save} />
      {routine.blocks.map((b, i) => (
        <Card key={i} style={{ gap: 6 }}>
          <Label>{b.name}</Label>
          {b.exercises.map((e, j) => (
            <View key={j} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Body weight="semibold" style={{ flex: 1 }}>{e.superset ? '↳ ' : ''}{e.name}</Body>
              <Body color={colors.muted}>{e.scheme}</Body>
            </View>
          ))}
        </Card>
      ))}
    </>
  );
}
