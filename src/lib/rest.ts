// Descanso entre series: duración elegida y aviso con notificación local
// (suena y vibra aunque la pantalla esté apagada o estés en otra app).
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getWatchSettings } from './watch';

export const REST_OPTIONS = [60, 90, 120, 180] as const;
const KEY = 'forja.rest';
const CHANNEL = 'rest';
const WARN_CHANNEL = 'rest-warn';
/** Aviso previo: unos segundos antes de terminar el descanso, una vibración corta (en el reloj, un toque en la muñeca). */
const WARN_BEFORE = 10;

export function getRestSeconds(): number {
  const v = Number(globalThis.localStorage?.getItem(KEY));
  return v > 0 ? v : 90;
}
export function setRestSeconds(s: number) {
  globalThis.localStorage?.setItem(KEY, String(s));
}

export const formatRest = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Con la app abierta avisa la propia pantalla (vibración), así que no hay cartel ni sonido.
// Igual queda en la lista de notificaciones: es lo que el teléfono reenvía al reloj
// (mientras entrenás la app está abierta, con la pantalla siempre encendida).
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

let ready: Promise<boolean> | null = null;
function prepare() {
  ready ??= (async () => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Fin del descanso',
        // eslint-disable-next-line import/namespace -- el enum existe; el plugin no lo ve en el re-export
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 400, 200, 400],
        sound: 'default',
      });
      await Notifications.setNotificationChannelAsync(WARN_CHANNEL, {
        name: 'Aviso antes de terminar el descanso',
        // eslint-disable-next-line import/namespace -- el enum existe; el plugin no lo ve en el re-export
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 150],
        sound: null,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  })().catch(() => false);
  return ready;
}

let scheduled: string[] = [];

/** Lo que viene después del descanso, para leerlo en la notificación (o en el reloj) sin mirar el teléfono. */
export type NextSet = { exercise: string; set: number; total: number; reps: string; weight?: string };

export function nextSetText(n: NextSet | null | undefined) {
  if (!n) return 'A la próxima serie 💪';
  const what = [`${n.reps} reps`, n.weight].filter(Boolean).join(' × ');
  return `${n.exercise} · serie ${n.set} de ${n.total}${what ? ` · ${what}` : ''}`;
}

/** Programa los avisos del descanso (reemplaza los anteriores): uno 10 s antes y otro al terminar. */
export async function scheduleRestEnd(endsAt: number, next?: NextSet | null) {
  if (Platform.OS === 'web') return;
  await cancelRestEnd();
  if (!(await prepare())) return;
  const seconds = Math.max(1, Math.round((endsAt - Date.now()) / 1000));
  const body = nextSetText(next);
  const ids = await Promise.all([
    getWatchSettings().warn && seconds > WARN_BEFORE * 2
      ? Notifications.scheduleNotificationAsync({
        content: { title: `Quedan ${WARN_BEFORE} s de descanso`, body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: seconds - WARN_BEFORE, channelId: WARN_CHANNEL },
      }).catch(() => null)
      : null,
    Notifications.scheduleNotificationAsync({
      content: { title: 'Terminó el descanso', body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: CHANNEL },
    }).catch(() => null),
  ]);
  scheduled = ids.filter((x): x is string => !!x);
}

export async function cancelRestEnd() {
  if (Platform.OS === 'web' || !scheduled.length) return;
  const ids = scheduled;
  scheduled = [];
  // Solo se cancelan los pendientes: uno ya mostrado (en el teléfono o el reloj) se deja ver.
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

/** Aviso de prueba para ver si llega al reloj. Devuelve false si no hay permiso de notificaciones. */
export async function sendTestAlert(seconds = 8): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (!(await prepare())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Prueba de FORJA ⌚', body: 'Si ves esto en el reloj, los avisos del descanso van a llegar.', sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: CHANNEL },
  });
  return true;
}

/** Estado del permiso de notificaciones: concedido, se puede pedir, o hay que ir a Ajustes. */
export async function notificationStatus(): Promise<'granted' | 'ask' | 'blocked' | 'unsupported'> {
  if (Platform.OS === 'web') return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'blocked';
}

export async function askNotifications() {
  ready = null; // vuelve a preguntar
  return prepare();
}
