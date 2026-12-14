import { useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { getCoachCode, joinCoach, myLinks, unlink, type CoachLink } from '@/lib/social';
import { Body, Button, Card, Display, ErrorBox, Field, IconButton, Label, Loading, PillTabs, PressableScale, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { AssignmentsInbox } from '@/components/AssignmentsInbox';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

type Tab = 'student' | 'coach';

export default function Coach() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const links = useQuery({ queryKey: ['coach-links'], queryFn: myLinks, retry: 0 });
  const [tab, setTab] = useState<Tab>('student');
  const coaches = (links.data ?? []).filter((l) => l.role === 'coach');
  const students = (links.data ?? []).filter((l) => l.role === 'student');

  function cut(l: CoachLink) {
    Alert.alert(l.role === 'coach' ? 'Dejar de compartir' : 'Quitar alumno',
      l.role === 'coach' ? `${l.name} ya no va a ver tu progreso.` : `Ya no vas a ver el progreso de ${l.name}.`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Confirmar', style: 'destructive', onPress: () => unlink(l).then(() => qc.invalidateQueries({ queryKey: ['coach-links'] })) },
      ]);
  }

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <Display size={40}>Entrenador</Display>
      <PillTabs<Tab> items={[{ key: 'student', label: 'Tengo entrenador' }, { key: 'coach', label: 'Soy entrenador' }]} value={tab} onChange={setTab} />
      {links.isLoading ? <Loading /> : null}
      {links.error ? <ErrorBox error={links.error} onRetry={links.refetch} /> : null}

      {tab === 'student' ? (
        <>
          <AssignmentsInbox />
          <JoinCard onJoined={() => qc.invalidateQueries({ queryKey: ['coach-links'] })} />
          {coaches.length ? <Label style={{ paddingHorizontal: 4 }}>Ven tu progreso</Label> : null}
          {coaches.map((l) => (
            <Row key={l.id} style={{ backgroundColor: colors.block, borderRadius: radius.lg, padding: 14, gap: 12 }}>
              <Icon name="user" color={colors.ink} />
              <Body weight="semibold" style={{ flex: 1 }}>{l.name}</Body>
              <Button title="Dejar de compartir" size="md" variant="ghost" onPress={() => cut(l)} />
            </Row>
          ))}
        </>
      ) : (
        <>
          <CodeCard />
          <Label style={{ paddingHorizontal: 4 }}>Mis alumnos ({students.length})</Label>
          {students.map((l) => (
            <PressableScale key={l.id} onPress={() => router.push(`/coach/${l.id}?name=${encodeURIComponent(l.name)}`)} accessibilityRole="button"
              onLongPress={() => cut(l)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.block, borderRadius: radius.lg, padding: 14 }}>
              <Icon name="user" color={colors.ink} />
              <View style={{ flex: 1 }}>
                <Body weight="semibold">{l.name}</Body>
                <Body size={13} color={colors.muted}>Desde {new Date(l.since).toLocaleDateString('es-AR')}</Body>
              </View>
              <Icon name="chevronRight" color={colors.muted} size={18} />
            </PressableScale>
          ))}
          {!students.length && !links.isLoading ? (
            <Body color={colors.muted}>Pasale tu código a tus alumnos. Cuando lo ingresen en su app, vas a ver su progreso y vas a poder mandarles planes desde cada rutina (“Mandar a alumno”).</Body>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function JoinCard({ onJoined }: { onJoined: () => void }) {
  const { colors } = useTheme();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  async function join() {
    setBusy(true);
    try {
      const r = await joinCoach(code);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert('¡Listo!', `${r.name} ya puede ver tu progreso y mandarte planes.`);
      setCode('');
      onJoined();
    } catch (e) {
      Alert.alert('No se pudo vincular', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={{ gap: 10 }}>
      <Label>Vincular con mi entrenador</Label>
      <Body size={14} color={colors.muted}>Pedile su código. Al ingresarlo le das permiso para ver tus entrenamientos y progreso (no tus fotos ni medidas). Lo podés cortar cuando quieras.</Body>
      <Field label="Código" value={code} onChangeText={(t) => setCode(t.toUpperCase())} autoCapitalize="characters" maxLength={8}
        style={{ backgroundColor: colors.bg, letterSpacing: 3 }} placeholder="Ej.: 4F7A2C9B" />
      <Button title="Vincular" icon="check" variant="ink" size="md" loading={busy} disabled={code.trim().length < 8} onPress={join} />
    </Card>
  );
}

function CodeCard() {
  const { colors } = useTheme();
  const code = useQuery({ queryKey: ['coach-code'], queryFn: getCoachCode, retry: 0 });
  return (
    <Card style={{ gap: 10 }}>
      <Label>Mi código de entrenador</Label>
      {code.error ? <ErrorBox error={code.error} onRetry={code.refetch} /> : null}
      <Display size={40} style={{ letterSpacing: 4 }}>{code.data ?? '········'}</Display>
      <Button title="Compartir código" icon="upload" variant="soft" size="md" disabled={!code.data}
        onPress={() => Share.share({ message: `Mi código de entrenador en FORJA es ${code.data}. Ingresalo en Perfil → Entrenador.` })} />
      <Body size={13} color={colors.muted}>Tus alumnos lo ingresan en Perfil → Entrenador.</Body>
    </Card>
  );
}
