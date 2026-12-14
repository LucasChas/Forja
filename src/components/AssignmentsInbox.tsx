import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { pendingAssignments, respondAssignment, type Assignment } from '@/lib/social';
import { setDraftFromAi } from '@/lib/draftStore';
import { Body, Button, Label, Row } from './ui';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

/** Planes nuevos que te mandó tu entrenador: revisar y guardar, o descartar. */
export function AssignmentsInbox() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['assignments'], queryFn: pendingAssignments, retry: 0 });
  if (!q.data?.length) return null;

  async function open(a: Assignment) {
    try {
      await respondAssignment(a.id, 'accepted');
      setDraftFromAi({ kind: 'copy' }, a.snapshot);
      void qc.invalidateQueries({ queryKey: ['assignments'] });
      router.push('/import/review');
    } catch (e) {
      Alert.alert('No se pudo abrir', e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <View style={{ gap: 8 }}>
      {q.data.map((a) => (
        <View key={a.id} style={{ backgroundColor: colors.ink, borderRadius: radius.xl, padding: 16, gap: 10 }}>
          <Label color={colors.bg}>Plan nuevo de tu entrenador</Label>
          <Body size={18} weight="bold" color={colors.bg}>{a.snapshot.name}</Body>
          {a.message ? <Body size={14} color={colors.bg} style={{ opacity: 0.85 }}>“{a.message}”</Body> : null}
          <Row style={{ gap: 8 }}>
            <Button title="Ver y guardar" size="md" variant="primary" style={{ flex: 1 }} onPress={() => open(a)} />
            <Button title="Descartar" size="md" variant="soft" style={{ flex: 1 }}
              onPress={() => respondAssignment(a.id, 'dismissed').then(() => qc.invalidateQueries({ queryKey: ['assignments'] }))} />
          </Row>
        </View>
      ))}
    </View>
  );
}
