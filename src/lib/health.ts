// Health Connect (Android): el puente con Samsung Health, Google Fit y las apps de los relojes.
// - Cada entrenamiento terminado se guarda como "Entrenamiento de fuerza" (aparece en Samsung Health).
// - El pulso que midió el reloj durante el entrenamiento se lee para mostrarlo en el detalle.
// - El peso corporal se puede traer de Health Connect.
// Necesita código nativo: en Expo Go y en iPhone todo responde "no disponible" sin romper nada.
import { Platform, TurboModuleRegistry } from 'react-native';
import { useSyncExternalStore } from 'react';

type HC = typeof import('react-native-health-connect');

let lib: HC | null | undefined;
/** La librería solo se carga si el módulo nativo está en la app (no en Expo Go). */
function hc(): HC | null {
  if (lib !== undefined) return lib;
  lib = null;
  if (Platform.OS !== 'android') return lib;
  try {
    if (!TurboModuleRegistry.get('HealthConnect')) return lib;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- carga perezosa: en Expo Go el módulo no existe
    lib = require('react-native-health-connect') as HC;
  } catch {
    lib = null;
  }
  return lib;
}

export type HealthStatus =
  | 'expo-go'      // Android, pero la app no trae el módulo (Expo Go o un APK viejo)
  | 'unsupported'  // iPhone o web
  | 'missing'      // Health Connect no está instalado o hay que actualizarlo
  | 'off'          // disponible, sin permisos todavía
  | 'on';          // conectado

const PERMISSIONS = [
  { accessType: 'write', recordType: 'ExerciseSession' },
  { accessType: 'read', recordType: 'ExerciseSession' },
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
  { accessType: 'read', recordType: 'Weight' },
  { accessType: 'write', recordType: 'Weight' },
] as const;

const KEY = 'forja.health';
const listeners = new Set<() => void>();
let status: HealthStatus | null = null;

function emit(s: HealthStatus) {
  status = s;
  listeners.forEach((l) => l());
}

/** Inicializa y mira si está conectado. */
export async function refreshHealth(): Promise<HealthStatus> {
  if (Platform.OS !== 'android') { emit('unsupported'); return 'unsupported'; }
  const h = hc();
  if (!h) { emit('expo-go'); return 'expo-go'; }
  try {
    const sdk = await h.getSdkStatus();
    if (sdk !== h.SdkAvailabilityStatus.SDK_AVAILABLE) { emit('missing'); return 'missing'; }
    await h.initialize();
    const granted = await h.getGrantedPermissions();
    const has = (t: string, a: string) => granted.some((g) => 'recordType' in g && g.recordType === t && g.accessType === a);
    const on = has('ExerciseSession', 'write') && globalThis.localStorage?.getItem(KEY) !== 'off';
    emit(on ? 'on' : 'off');
    return on ? 'on' : 'off';
  } catch {
    emit('missing');
    return 'missing';
  }
}

export function useHealthStatus() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => status, () => status);
}

/** Pide los permisos (abre la pantalla de Health Connect). */
export async function connectHealth(): Promise<HealthStatus> {
  const h = hc();
  if (!h) return refreshHealth();
  await h.initialize();
  await h.requestPermission([...PERMISSIONS]);
  globalThis.localStorage?.removeItem(KEY);
  return refreshHealth();
}

/** Deja de usar Health Connect desde FORJA (los permisos se quitan desde Health Connect). */
export function disconnectHealth() {
  globalThis.localStorage?.setItem(KEY, 'off');
  emit(status === 'on' ? 'off' : status ?? 'off');
}

export function openHealthSettings() {
  hc()?.openHealthConnectSettings();
}

const isOn = async () => (status ?? (await refreshHealth())) === 'on';

/** Guarda un entrenamiento terminado. clientRecordId evita duplicados si se vuelve a mandar. */
export async function writeWorkout(w: { sessionId: string; title: string; start: string; end: string; notes?: string | null }) {
  const h = hc();
  if (!h || !(await isOn())) return false;
  try {
    await h.insertRecords([{
      recordType: 'ExerciseSession',
      exerciseType: h.ExerciseType.STRENGTH_TRAINING,
      title: `FORJA · ${w.title}`,
      notes: w.notes ?? undefined,
      startTime: w.start,
      endTime: w.end,
      metadata: { clientRecordId: `forja-${w.sessionId}`, clientRecordVersion: 1 },
    }]);
    return true;
  } catch {
    return false;
  }
}

export type HeartSummary = { avg: number; max: number; min: number; samples: number; calories: number | null };

/** Pulso medido por el reloj entre el inicio y el fin del entrenamiento. */
export async function heartRateBetween(start: string, end: string): Promise<HeartSummary | null> {
  const h = hc();
  if (!h || !(await isOn())) return null;
  const timeRangeFilter = { operator: 'between' as const, startTime: start, endTime: end };
  try {
    const hr = await h.aggregateRecord({ recordType: 'HeartRate', timeRangeFilter });
    if (!hr.MEASUREMENTS_COUNT) return null;
    let calories: number | null = null;
    try {
      const cal = await h.aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter });
      calories = cal.ACTIVE_CALORIES_TOTAL?.inKilocalories ? Math.round(cal.ACTIVE_CALORIES_TOTAL.inKilocalories) : null;
    } catch {}
    return { avg: Math.round(hr.BPM_AVG), max: Math.round(hr.BPM_MAX), min: Math.round(hr.BPM_MIN), samples: hr.MEASUREMENTS_COUNT, calories };
  } catch {
    return null;
  }
}

/** Pesos de los últimos días (de una balanza, Samsung Health, etc.), uno por día, el último de cada día. */
export async function recentWeights(days = 90): Promise<{ date: string; kg: number }[]> {
  const h = hc();
  if (!h || !(await isOn())) return [];
  const startTime = new Date(Date.now() - days * 86400_000).toISOString();
  try {
    const res = await h.readRecords('Weight', { timeRangeFilter: { operator: 'after', startTime } });
    const byDay = new Map<string, number>();
    for (const r of res.records) {
      const d = new Date(r.time);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      byDay.set(key, Math.round(r.weight.inKilograms * 10) / 10);
    }
    return [...byDay.entries()].map(([date, kg]) => ({ date, kg })).sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

/** Manda a Health Connect el peso que cargaste en FORJA. */
export async function writeWeight(kg: number, date: string) {
  const h = hc();
  if (!h || !(await isOn())) return false;
  try {
    await h.insertRecords([{
      recordType: 'Weight', weight: { unit: 'kilograms', value: kg }, time: new Date(`${date}T12:00:00`).toISOString(),
      metadata: { clientRecordId: `forja-weight-${date}`, clientRecordVersion: Math.round(Date.now() / 1000) },
    }]);
    return true;
  } catch {
    return false;
  }
}
