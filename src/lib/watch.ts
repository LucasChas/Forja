// Reloj: qué reloj usás, cómo conectarlo según tu teléfono y opciones del entrenamiento para que los avisos lleguen.
// Funciona con cualquier reloj que muestre las notificaciones del teléfono (Galaxy Watch, Pixel, Apple Watch, Garmin…).
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

export type PhoneKind = 'samsung' | 'pixel' | 'android' | 'iphone' | 'web';
export type WatchKind = 'galaxy' | 'wearos' | 'apple' | 'garmin' | 'amazfit' | 'huawei' | 'xiaomi' | 'fitbit' | 'other';

export const WATCHES: { key: WatchKind; label: string; app: string; androidOnly?: boolean; iphoneOnly?: boolean }[] = [
  { key: 'galaxy', label: 'Galaxy Watch', app: 'Galaxy Wearable', androidOnly: true },
  { key: 'wearos', label: 'Pixel Watch u otro Wear OS', app: 'Pixel Watch (o Wear OS)', androidOnly: true },
  { key: 'apple', label: 'Apple Watch', app: 'Watch', iphoneOnly: true },
  { key: 'garmin', label: 'Garmin', app: 'Garmin Connect' },
  { key: 'amazfit', label: 'Amazfit', app: 'Zepp' },
  { key: 'huawei', label: 'Huawei', app: 'Huawei Health' },
  { key: 'xiaomi', label: 'Xiaomi / Redmi', app: 'Mi Fitness' },
  { key: 'fitbit', label: 'Fitbit', app: 'Fitbit' },
  { key: 'other', label: 'Otro', app: 'la app de tu reloj' },
];

export const PHONE_LABEL: Record<PhoneKind, string> = {
  samsung: 'Samsung Galaxy', pixel: 'Google Pixel', android: 'Android', iphone: 'iPhone', web: 'Navegador',
};

/** Qué teléfono es, para adaptar los pasos. */
export function detectPhone(): PhoneKind {
  if (Platform.OS === 'ios') return 'iphone';
  if (Platform.OS !== 'android') return 'web';
  const brand = `${Device.manufacturer ?? ''} ${Device.brand ?? ''}`.toLowerCase();
  if (brand.includes('samsung')) return 'samsung';
  if (brand.includes('google')) return 'pixel';
  return 'android';
}

export function phoneModel() {
  return Device.modelName ?? null;
}

// Preferencias ---------------------------------------------------------------------------
export type WatchSettings = {
  watch: WatchKind | null;
  /** Pantalla siempre encendida mientras entrenás. Con algunos relojes conviene apagarla para que lleguen los avisos. */
  keepAwake: boolean;
  /** Aviso 10 s antes de terminar el descanso. */
  warn: boolean;
};

const KEY = 'forja.watch';
const DEFAULTS: WatchSettings = { watch: null, keepAwake: true, warn: true };
const listeners = new Set<() => void>();
let cache: WatchSettings | null = null;

export function getWatchSettings(): WatchSettings {
  if (cache) return cache;
  try {
    cache = { ...DEFAULTS, ...JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') };
  } catch {
    cache = { ...DEFAULTS };
  }
  return cache!;
}

export function setWatchSettings(change: Partial<WatchSettings>) {
  cache = { ...getWatchSettings(), ...change };
  globalThis.localStorage?.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

export function useWatchSettings() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getWatchSettings, getWatchSettings);
}

/** Al elegir el reloj se ajusta la pantalla: el Apple Watch solo recibe avisos con el iPhone bloqueado. */
export function chooseWatch(watch: WatchKind) {
  setWatchSettings({ watch, keepAwake: watch !== 'apple' });
}

export function compatible(watch: WatchKind, phone: PhoneKind) {
  const w = WATCHES.find((x) => x.key === watch)!;
  if (w.androidOnly && phone === 'iphone') return false;
  if (w.iphoneOnly && phone !== 'iphone' && phone !== 'web') return false;
  return true;
}

// Pasos según teléfono y reloj -------------------------------------------------------------
export type Step = { title: string; text: string; action?: 'settings' | 'test' };

/** Nombre con el que la app aparece en las listas del teléfono y del reloj (en desarrollo, Expo Go). */
export const appName = (dev: boolean) => (dev ? 'Expo Go' : 'FORJA');

export function stepsFor(phone: PhoneKind, watch: WatchKind, dev: boolean): Step[] {
  const name = appName(dev);
  const w = WATCHES.find((x) => x.key === watch)!;
  const steps: Step[] = [];

  steps.push({
    title: 'Permitir notificaciones',
    text: phone === 'iphone'
      ? `Ajustes del iPhone → Notificaciones → ${name}: activá "Permitir notificaciones", con sonido y avisos.`
      : `Ajustes → Apps → ${name} → Notificaciones: activadas, y dentro "Fin del descanso" y "Aviso antes de terminar el descanso".`,
    action: 'settings',
  });

  if (phone === 'samsung' || phone === 'android' || phone === 'pixel') {
    steps.push({
      title: 'Que el teléfono no la duerma',
      text: phone === 'samsung'
        ? `Ajustes → Apps → ${name} → Batería → "Sin restricciones". Samsung frena los avisos programados de las apps que manda a suspensión.`
        : `Ajustes → Apps → ${name} → Batería → "Sin restricciones" (o "No optimizar"). Si no, el aviso del descanso puede llegar tarde.`,
      action: 'settings',
    });
  }

  switch (watch) {
    case 'galaxy':
      steps.push({
        title: 'Activar FORJA en el reloj',
        text: `App Galaxy Wearable → Ajustes del reloj → Notificaciones → Notificaciones de apps → activá ${name}.`,
      });
      steps.push({
        title: 'Que llegue aunque uses el teléfono',
        text: 'En Galaxy Wearable → Ajustes del reloj → Notificaciones → "Mostrar notificaciones del teléfono en el reloj", elegí "Siempre" (no "Cuando no se usa el teléfono"). Mientras entrenás la pantalla del teléfono queda encendida y, si no, el reloj no vibra.',
      });
      break;
    case 'wearos':
      steps.push({
        title: 'Activar FORJA en el reloj',
        text: `App ${w.app} → Notificaciones → activá ${name}. Si no vibra con el teléfono desbloqueado, apagá abajo "Pantalla encendida mientras entrenás".`,
      });
      break;
    case 'apple':
      steps.push({
        title: 'Reflejar los avisos en el reloj',
        text: `App Watch del iPhone → Notificaciones → ${name} → "Reflejar alertas del iPhone".`,
      });
      steps.push({
        title: 'Bloqueá el iPhone entre series',
        text: 'El Apple Watch solo muestra los avisos con el iPhone bloqueado. Por eso "Pantalla encendida mientras entrenás" queda apagada: bloqueá el teléfono después de cada serie.',
      });
      break;
    case 'garmin':
      steps.push({
        title: 'Notificaciones inteligentes',
        text: `Garmin Connect → Dispositivos → tu reloj → Notificaciones y alertas → Notificaciones inteligentes → "Durante la actividad": Mostrar.${phone === 'iphone' ? '' : ` En "Apps", activá ${name}.`}`,
      });
      break;
    case 'amazfit':
      steps.push({
        title: 'Activar FORJA en el reloj',
        text: `App Zepp → Perfil → tu reloj → Notificaciones de apps → activá ${name}. Si hay una opción para avisar solo con la pantalla del teléfono apagada, desactivala.`,
      });
      break;
    case 'huawei':
      steps.push({
        title: 'Activar FORJA en el reloj',
        text: `App Huawei Health → Dispositivos → tu reloj → Notificaciones → activá ${name}.`,
      });
      break;
    case 'xiaomi':
      steps.push({
        title: 'Activar FORJA en el reloj',
        text: `App Mi Fitness → tu dispositivo → Notificaciones de apps → activá ${name}. Si hay "Solo con la pantalla bloqueada", desactivalo.`,
      });
      break;
    case 'fitbit':
      steps.push({
        title: 'Activar FORJA en el reloj',
        text: `App Fitbit → tu reloj → Notificaciones → Notificaciones de apps → activá ${name}.`,
      });
      break;
    default:
      steps.push({
        title: 'Activar FORJA en el reloj',
        text: `En la app de tu reloj, buscá Notificaciones o Notificaciones de apps y activá ${name}. Si hay una opción para avisar solo con el teléfono bloqueado, desactivala o bloqueá el teléfono entre series.`,
      });
  }

  steps.push({
    title: 'Probarlo',
    text: 'Tocá "Mandar aviso de prueba", bloqueá el teléfono y esperá 8 segundos: el reloj tiene que vibrar.',
    action: 'test',
  });
  return steps;
}
