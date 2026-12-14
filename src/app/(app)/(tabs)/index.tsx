import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getActiveRoutine, getProfile, recentSessions } from '@/lib/api';
import { Body, Button, Display, Empty, ErrorBox, Label, Loading, PillTabs, Row, Screen } from '@/components/ui';
import { ExerciseCard } from '@/components/ExerciseCard';
import { formatDuration, shortDate } from '@/lib/text';
import { AssignmentsInbox } from '@/components/AssignmentsInbox';
import { useTheme } from '@/providers/ThemeProvider';

export default function Today() {
  const { colors } = useTheme();
  const profile = useQuery({ queryKey: ['profile'], queryFn: getProfile });
  const routine = useQuery({ queryKey: ['routine', 'active'], queryFn: getActiveRoutine });
  const sessions = useQuery({ queryKey: ['sessions', 'recent'], queryFn: () => recentSessions(5) });
  const [blockId, setBlockId] = useState<string | null>(null);

  const blocks = useMemo(() => routine.data?.routine_blocks ?? [], [routine.data]);
  // Sugerir el siguiente día después del último entrenado.
  const suggestedId = useMemo(() => {
    if (blocks.length === 0) return null;
    const lastName = sessions.data?.[0]?.block?.name;
    const days = blocks.filter((b) => b.kind === 'day');
    const lastIdx = days.findIndex((b) => b.name === lastName);
    return (lastIdx >= 0 ? days[(lastIdx + 1) % days.length] : days[0] ?? blocks[0]).id;
  }, [blocks, sessions.data]);

  if (routine.isLoading) return <Loading />;
  const block = blocks.find((b) => b.id === (blockId ?? suggestedId)) ?? blocks[0];
  const first = profile.data?.display_name?.split(' ')[0];

  return (
    <Screen inTabs>
      <View style={{ gap: 4 }}>
        <Label>{first ? `Hola, ${first}` : 'Hoy'}</Label>
        <Display size={40}>{routine.data ? routine.data.name : 'Sin rutina activa'}</Display>
      </View>

      <AssignmentsInbox />
      {routine.error ? <ErrorBox error={routine.error} onRetry={routine.refetch} /> : null}

      {!routine.data && !routine.error ? (
        <Empty
          title="Cargá tu plan"
          text="Subí el PDF o la foto del plan de tu entrenador y lo digitalizamos, o armalo a mano."
          action={
            <View style={{ gap: 10, alignSelf: 'stretch', marginTop: 8 }}>
              <Button title="Importar plan" icon="upload" onPress={() => router.push('/import')} />
              <Button title="Crear a mano" variant="soft" icon="edit" onPress={() => router.push('/routine/new')} />
            </View>
          }
        />
      ) : null}

      {routine.data && blocks.length > 0 ? (
        <>
          <PillTabs items={blocks.map((b) => ({ key: b.id, label: b.name }))} value={block?.id ?? ''} onChange={setBlockId} />
          {block ? (
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <Display size={28}>{block.name}</Display>
                <Body color={colors.muted}>{block.block_exercises.length} ejercicios</Body>
              </Row>
              {block.block_exercises.map((be, i) => <ExerciseCard key={be.id} item={be} index={i} />)}
              {block.block_exercises.length > 0 ? (
                <Button title="Empezar entrenamiento" icon="play" onPress={() => router.push(`/workout/${block.id}`)} />
              ) : (
                <Button title="Agregar ejercicios" variant="soft" onPress={() => router.push(`/routine/${routine.data!.id}`)} />
              )}
            </>
          ) : null}
        </>
      ) : null}

      {sessions.data && sessions.data.length > 0 ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          <Label>Últimos entrenamientos</Label>
          {sessions.data.map((s) => (
            <Row key={s.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <View style={{ flex: 1 }}>
                <Body weight="semibold">{s.block?.name ?? 'Entrenamiento'}</Body>
                <Body color={colors.muted} size={13}>
                  {s.finished_at
                    ? `${formatDuration(Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000)) ?? 'Terminado'}`
                    : 'Sin terminar'}
                </Body>
                {s.notes ? <Body color={colors.muted} size={13} numberOfLines={2}>📝 {s.notes}</Body> : null}
              </View>
              <Body color={colors.muted} size={14}>{shortDate(s.started_at)}</Body>
            </Row>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
