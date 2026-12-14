// Sugerencias para la próxima sesión a partir de la última vez (funciones puras, sin red).
import { EQUIPMENT, type Equipment } from './equipment';
import { fmtW, fmtWU, fromUnit, getUnit } from './units';
import type { SetLog } from './types';

export type Suggestion = {
  kind: 'up' | 'keep' | 'reps';
  text: string;
  /** Cuánto sumar al peso TOTAL de cada serie, en kg (solo kind 'up'). */
  incrementKg?: number;
};

/** Salto de peso habitual según cómo se carga (en kg, aunque se use lb). */
export function increment(equipment: Equipment): number {
  if (getUnit() === 'lb') return fromUnit(equipment === 'plate_loaded' ? 10 : 5)!;
  switch (equipment) {
    case 'plate_loaded': return 5;
    case 'dumbbell': return 2;
    default: return 2.5;
  }
}

/**
 * Regla simple de doble progresión:
 * - completaste todas las reps → subí un salto (dos si te sobraban 3+ reps en reserva);
 * - llegaste al fallo justo (RIR 0) → repetí el peso;
 * - te faltaron reps → mantené el peso hasta completarlas.
 */
export function suggest(prev: SetLog[] | undefined, targets: number[], equipment: Equipment): Suggestion | null {
  const sets = (prev ?? []).filter((s) => s.done)
    .map((s) => ({ reps: s.reps ?? 0, target: s.target_reps ?? targets[s.set_number - 1] ?? 0, kg: Number(s.weight_kg ?? 0), rir: s.rir }))
    .filter((s) => s.target > 0);
  if (sets.length === 0) return null;
  const missing = sets.reduce((a, s) => a + Math.max(0, s.target - s.reps), 0);
  const rirs = sets.map((s) => s.rir).filter((r): r is number => r != null);
  const avgRir = rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null;

  if (equipment === 'bodyweight') {
    return missing === 0
      ? { kind: 'reps', text: 'La última vez completaste todas las reps: probá sumar 1 o 2 por serie, o agregá lastre.' }
      : { kind: 'keep', text: `La última vez te faltaron ${missing} ${missing === 1 ? 'rep' : 'reps'}: buscá completarlas hoy.` };
  }

  const top = Math.max(...sets.map((s) => s.kg));
  if (missing > 0) {
    return { kind: 'keep', text: `La última vez te faltaron ${missing} ${missing === 1 ? 'rep' : 'reps'}: mantené ${fmtWU(top)} hasta completarlas.` };
  }
  if (avgRir != null && avgRir < 0.5) {
    return { kind: 'keep', text: 'Completaste todo, pero al fallo (RIR 0): repetí el peso una sesión más para afianzarlo.' };
  }
  const steps = avgRir != null && avgRir >= 3 ? 2 : 1;
  const inc = increment(equipment) * steps;
  const each = equipment === 'dumbbell' ? ' por mancuerna' : '';
  return {
    kind: 'up',
    incrementKg: inc,
    text: `La última vez completaste todas las reps${steps === 2 ? ' y te sobraba resto' : ''}: probá ${fmtWU(top + inc)} (+${fmtW(inc)}${each}).`,
  };
}

export type WarmupSet = { kg: number; reps: number; side: number | null };

/**
 * Series de aproximación antes de la primera serie efectiva (barra o máquina con discos):
 * barra sola × 10, 40 % × 5, 60 % × 3, 80 % × 1, redondeado a lo que se puede cargar.
 */
export function warmupSets(workKg: number | null, base: number, equipment: Equipment): WarmupSet[] {
  if (!workKg || !EQUIPMENT[equipment].perSide) return [];
  const step = getUnit() === 'lb' ? fromUnit(5)! : equipment === 'plate_loaded' ? 5 : 2.5; // lo mínimo que se suma con dos discos chicos
  if (workKg < base + step * 8) return []; // pesos livianos: no hace falta
  const round = (kg: number) => Math.max(base, base + Math.round((kg - base) / step) * step);
  const steps: [number, number][] = equipment === 'barbell' ? [[0, 10], [0.4, 5], [0.6, 3], [0.8, 1]] : [[0.4, 8], [0.6, 4], [0.8, 1]];
  const out: WarmupSet[] = [];
  for (const [pct, reps] of steps) {
    const kg = pct === 0 ? base : round(workKg * pct);
    if (kg >= workKg - step / 2) continue;
    if (out.length && Math.abs(out[out.length - 1].kg - kg) < step / 2) continue;
    out.push({ kg, reps, side: (kg - base) / 2 });
  }
  return out;
}
