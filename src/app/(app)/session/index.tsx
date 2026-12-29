import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { listSessions, type SessionListItem } from '@/lib/history';
import { Display, Empty, ErrorBox, IconButton, Label, Loading, Screen } from '@/components/ui';
import { SessionList } from '@/components/SessionList';

const monthOf = (iso: string) => {
  const s = new Date(iso).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Todos los entrenamientos, agrupados por mes. */
export default function History() {
  const q = useQuery({ queryKey: ['sessions', 'all'], queryFn: () => listSessions() });
  if (q.isLoading) return <Loading />;
  const groups: { month: string; items: SessionListItem[] }[] = [];
  for (const s of q.data ?? []) {
    const month = monthOf(s.started_at);
    if (groups.at(-1)?.month !== month) groups.push({ month, items: [] });
    groups.at(-1)!.items.push(s);
  }
  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={40}>Historial</Display>
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {q.data && q.data.length === 0 ? <Empty title="Sin entrenamientos" text="Cuando termines tu primer entrenamiento lo vas a ver acá con todas sus series." /> : null}
      {groups.map((g) => (
        <View key={g.month} style={{ gap: 8 }}>
          <Label style={{ paddingHorizontal: 4 }}>{g.month}</Label>
          <SessionList items={g.items} />
        </View>
      ))}
    </Screen>
  );
}
