// Descanso entre series: duración elegida y aviso con notificación local
// (suena y vibra aunque la pantalla esté apagada o estés en otra app).
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const REST_OPTIONS = [60, 90, 120, 180] as const;
const KEY = 'forja.rest';
const CHANNEL = 'rest';

export function getRestSeconds(): number {
  const v = Number(globalThis.localStorage?.getItem(KEY));
  return v > 0 ? v : 90;
}
export function setRestSeconds(s: number) {
  globalThis.localStorage?.setItem(KEY, String(s));
}

export const formatRest = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Con la app abierta avisa la propia pantalla (vibración); la notificación es para cuando no la estás mirando.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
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
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  })().catch(() => false);
  return ready;
}

let scheduled: string | null = null;

/** Programa el aviso de fin de descanso (reemplaza el anterior). */
export async function scheduleRestEnd(endsAt: number) {
  if (Platform.OS === 'web') return;
  await cancelRestEnd();
  if (!(await prepare())) return;
  const seconds = Math.max(1, Math.round((endsAt - Date.now()) / 1000));
  scheduled = await Notifications.scheduleNotificationAsync({
    content: { title: 'Terminó el descanso', body: 'A la próxima serie 💪', sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: CHANNEL },
  }).catch(() => null);
}

export async function cancelRestEnd() {
  if (Platform.OS === 'web' || !scheduled) return;
  const id = scheduled;
  scheduled = null;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}
