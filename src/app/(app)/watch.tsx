import { useCallback, useState } from 'react';
import { Alert, Linking, Switch, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import {
  PHONE_LABEL, WATCHES, chooseWatch, compatible, detectPhone, phoneModel, setWatchSettings, stepsFor, useWatchSettings,
  type PhoneKind, type Step,
} from '@/lib/watch';
import { connectHealth, disconnectHealth, openHealthSettings, refreshHealth, useHealthStatus } from '@/lib/health';
import { askNotifications, nextSetText, notificationStatus, sendTestAlert } from '@/lib/rest';
import { Body, Button, Card, Display, IconButton, Label, PressableScale, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/lib/theme';

// En Expo Go la app figura como "Expo Go" en las listas de notificaciones del teléfono y del reloj.
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const PHONES: PhoneKind[] = ['samsung', 'pixel', 'android', 'iphone'];

/** Conectar el reloj: los pasos cambian según el teléfono y el reloj que tengas. */
export default function WatchScreen() {
  const { colors } = useTheme();
  const prefs = useWatchSettings();
  const [phone, setPhone] = useState<PhoneKind>(detectPhone);
  const [perm, setPerm] = useState<'granted' | 'ask' | 'blocked' | 'unsupported' | null>(null);
  const model = phoneModel();

  // Al volver de Ajustes se vuelve a mirar el permiso.
  useFocusEffect(useCallback(() => { notificationStatus().then(setPerm).catch(() => setPerm(null)); }, []));

  const steps = prefs.watch ? stepsFor(phone, prefs.watch, IN_EXPO_GO) : [];

  async function test() {
    const ok = await sendTestAlert(8);
    if (!ok) return Alert.alert('Sin permiso', 'Primero permití las notificaciones (paso 1).');
    Alert.alert('Aviso en camino', 'Bloqueá el teléfono ahora. En 8 segundos el reloj tiene que vibrar con "Prueba de FORJA".');
  }

  function runAction(step: Step) {
    if (step.action === 'test') return test();
    if (step.action === 'settings') return Linking.openSettings();
  }

  return (
    <Screen>
      <IconButton icon="chevronLeft" label="Volver" onPress={() => router.back()} />
      <View style={{ gap: 6 }}>
        <Display size={40}>Reloj</Display>
        <Body color={colors.muted}>
          El descanso te avisa en la muñeca 10 segundos antes de terminar y al terminar, con la serie que sigue. Funciona con cualquier reloj que muestre las notificaciones del teléfono.
        </Body>
      </View>

      <Preview />

      {/* Teléfono */}
      <Card style={{ gap: 10 }}>
        <Label>Tu teléfono</Label>
        <Body weight="semibold">{PHONE_LABEL[phone]}{model ? ` · ${model}` : ''}</Body>
        <Row style={{ flexWrap: 'wrap', gap: 8 }}>
          {PHONES.map((p) => (
            <Chip key={p} label={PHONE_LABEL[p]} selected={phone === p} onPress={() => setPhone(p)} />
          ))}
        </Row>
        <Body size={12} color={colors.muted}>Lo detectamos solo. Cambialo si no es el tuyo.</Body>
      </Card>

      {/* Reloj */}
      <Card style={{ gap: 10 }}>
        <Label>¿Qué reloj tenés?</Label>
        <Row style={{ flexWrap: 'wrap', gap: 8 }}>
          {WATCHES.map((w) => {
            const ok = compatible(w.key, phone);
            return <Chip key={w.key} label={w.label} selected={prefs.watch === w.key} disabled={!ok} onPress={() => chooseWatch(w.key)} />;
          })}
        </Row>
        {prefs.watch && !compatible(prefs.watch, phone) ? (
          <Body size={13} color={colors.danger}>
            {prefs.watch === 'apple' ? 'El Apple Watch solo funciona con iPhone.' : 'Este reloj no funciona con iPhone (necesita un teléfono Android).'}
          </Body>
        ) : null}
      </Card>

      {perm && perm !== 'granted' && perm !== 'unsupported' ? (
        <Card style={{ gap: 10, borderWidth: 1.5, borderColor: colors.accent }}>
          <Body weight="semibold">Las notificaciones están desactivadas</Body>
          <Body size={14} color={colors.muted}>Sin ellas no llega nada al reloj.</Body>
          {perm === 'ask'
            ? <Button title="Permitir notificaciones" size="md" onPress={async () => { await askNotifications(); setPerm(await notificationStatus()); }} />
            : <Button title="Abrir ajustes" size="md" variant="ink" onPress={() => Linking.openSettings()} />}
        </Card>
      ) : null}

      {/* Pasos */}
      {prefs.watch ? (
        <View style={{ gap: 10 }}>
          <Label style={{ paddingHorizontal: 4 }}>Pasos para conectarlo</Label>
          {steps.map((s, i) => (
            <Card key={s.title} style={{ gap: 8 }}>
              <Row style={{ gap: 12, alignItems: 'flex-start' }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Body size={13} weight="bold" color={colors.bg}>{i + 1}</Body>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Body weight="semibold">{s.title}</Body>
                  <Body size={14} color={colors.muted}>{s.text}</Body>
                </View>
              </Row>
              {s.action ? (
                <Button size="md" variant={s.action === 'test' ? 'primary' : 'soft'}
                  title={s.action === 'test' ? 'Mandar aviso de prueba' : 'Abrir ajustes de la app'}
                  icon={s.action === 'test' ? 'watch' : undefined} onPress={() => runAction(s)} />
              ) : null}
            </Card>
          ))}
          {IN_EXPO_GO ? (
            <Body size={12} color={colors.muted}>Estás en modo desarrollo: en las listas del teléfono y del reloj la app aparece como {'"Expo Go"'}.</Body>
          ) : null}
        </View>
      ) : null}

      {/* Opciones */}
      <Card style={{ gap: 14 }}>
        <Label>Durante el entrenamiento</Label>
        <Toggle title="Pantalla encendida mientras entrenás"
          text={prefs.watch === 'apple'
            ? 'Apagada: el Apple Watch solo recibe avisos con el iPhone bloqueado.'
            : 'Si tu reloj no vibra con el teléfono desbloqueado, apagala y bloqueá el teléfono entre series.'}
          value={prefs.keepAwake} onChange={(keepAwake) => setWatchSettings({ keepAwake })} />
        <Toggle title="Aviso 10 segundos antes" text="Una vibración corta para prepararte antes de que termine el descanso."
          value={prefs.warn} onChange={(warn) => setWatchSettings({ warn })} />
      </Card>

      {phone !== 'iphone' ? <HealthSection /> : null}
      <Coming watch={prefs.watch} phone={phone} />
    </Screen>
  );
}

/** Samsung Health / Health Connect: entrenamientos, pulso y peso. */
function HealthSection() {
  const { colors } = useTheme();
  const status = useHealthStatus();
  useFocusEffect(useCallback(() => { void refreshHealth(); }, []));
  const text: Record<string, string> = {
    unsupported: 'Health Connect es de Android. En este equipo no está disponible.',
    'expo-go': 'Disponible en la app instalada (APK o tienda). Expo Go no trae el módulo de Health Connect, así que acá no se puede conectar.',
    missing: 'Falta Health Connect o hay que actualizarlo. En Android 14 o más viene incluido (Ajustes → Seguridad y privacidad → Health Connect); en versiones anteriores se instala desde Play Store.',
    off: 'Conectalo para que cada entrenamiento aparezca en Samsung Health y ver en FORJA el pulso que midió el reloj.',
    on: 'Conectado. Cada entrenamiento terminado aparece en Samsung Health como "Entrenamiento de fuerza", y en el detalle ves el pulso del reloj.',
  };
  return (
    <Card style={{ gap: 10 }}>
      <Label>Samsung Health y Health Connect</Label>
      <Body size={14} color={status === 'on' ? colors.data : colors.muted}>{text[status ?? 'off'] ?? text.off}</Body>
      {status === 'off' ? <Button title="Conectar" size="md" onPress={() => { connectHealth().catch((e) => Alert.alert('No se pudo conectar', e instanceof Error ? e.message : String(e))); }} /> : null}
      {status === 'on' || status === 'off' ? (
        <Body size={12} color={colors.muted}>
          En Samsung Health → Ajustes → Health Connect, permití que comparta el pulso y el peso, así FORJA los puede leer.
        </Body>
      ) : null}
      {status === 'on' ? (
        <Row style={{ gap: 10 }}>
          <Button title="Permisos" variant="soft" size="md" style={{ flex: 1 }} onPress={openHealthSettings} />
          <Button title="Desconectar" variant="danger" size="md" style={{ flex: 1 }} onPress={disconnectHealth} />
        </Row>
      ) : null}
    </Card>
  );
}

/** Cómo se ve el aviso en el reloj. */
function Preview() {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 6 }} accessible
      accessibilityLabel="Ejemplo del aviso en el reloj: Terminó el descanso. Press de banca, serie 3 de 4, 10 reps por 30 kilos por lado.">
      <View style={{ width: 196, height: 196, borderRadius: 98, backgroundColor: '#000', borderWidth: 6, borderColor: colors.blockStrong, alignItems: 'center', justifyContent: 'center', padding: 26, gap: 6 }}>
        <Icon name="clock" color="#FF4D40" size={22} />
        <Body size={14} weight="bold" color="#FFFFFF" style={{ textAlign: 'center' }}>Terminó el descanso</Body>
        <Body size={12} color="#C9D3E1" style={{ textAlign: 'center' }}>
          {nextSetText({ exercise: 'Press de banca', set: 3, total: 4, reps: '10', weight: '30 kg por lado' })}
        </Body>
      </View>
    </View>
  );
}

function Coming({ watch, phone }: { watch: string | null; phone: PhoneKind }) {
  const { colors } = useTheme();
  const items = [
    ...(phone === 'iphone' ? ['Apple Health: tus entrenamientos de FORJA aparecen ahí, y el pulso que mide el reloj se ve en cada sesión.'] : []),
    ...(watch === 'galaxy' || watch === 'wearos' ? ['App de FORJA en el reloj: marcar la serie, ajustar reps y peso, y ver el descanso desde la muñeca.'] : []),
  ];
  if (!items.length) return null;
  return (
    <Card style={{ gap: 8 }}>
      <Label>Próximamente</Label>
      {items.map((t) => (
        <Row key={t} style={{ gap: 10, alignItems: 'flex-start' }}>
          <Icon name="sparkle" color={colors.muted} size={16} />
          <Body size={14} color={colors.muted} style={{ flex: 1 }}>{t}</Body>
        </Row>
      ))}
      <Body size={12} color={colors.muted}>Necesitan la app instalada desde el APK o la tienda: no funcionan dentro de Expo Go.</Body>
    </Card>
  );
}

function Chip({ label, selected, disabled, onPress }: { label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale accessibilityRole="radio" accessibilityState={{ selected, disabled }} accessibilityLabel={label}
      onPress={disabled ? undefined : onPress}
      style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: selected ? colors.ink : colors.bg, opacity: disabled ? 0.4 : 1 }}>
      <Body size={14} weight="semibold" color={selected ? colors.bg : colors.ink}>{label}</Body>
    </PressableScale>
  );
}

function Toggle({ title, text, value, onChange }: { title: string; text: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <Row style={{ gap: 12, alignItems: 'center' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Body weight="semibold">{title}</Body>
        <Body size={13} color={colors.muted}>{text}</Body>
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={title}
        trackColor={{ true: colors.ink, false: colors.blockStrong }} thumbColor={colors.bg} />
    </Row>
  );
}
